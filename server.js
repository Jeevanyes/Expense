require('dotenv').config();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // Bypass self-signed/corporate SSL certificate issues
const express = require('express');
const cors = require('cors');
const { wrapper } = require('axios-cookiejar-support');
const axios = require('axios');
const { CookieJar } = require('tough-cookie');
const multer = require('multer');

// Configure multer to keep uploaded files in memory
const upload = multer({ storage: multer.memoryStorage() });

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// --- Configuration ---
// It is recommended to put these values in a .env file instead of hardcoding them.
const SAP_BASE_URL = process.env.SAP_BASE_URL || 'https://emamidev.emami.local:4440/sap/opu/odata/sap/ZFI_EXPCLAIM_SRV';
const SAP_USERNAME = process.env.SAP_USERNAME || 'IT_FCOMMON';
const SAP_PASSWORD = process.env.SAP_PASSWORD || 'Emami@1234';



// --- Axios Client Setup ---
// Setting up the cookie jar to automatically manage SAP session cookies
const jar = new CookieJar();
const client = wrapper(axios.create({
    jar,
    withCredentials: true,
    auth: {
        username: SAP_USERNAME,
        password: SAP_PASSWORD
    },
    params: {
        'sap-client': '900', // Changed from 100 to 900 based on SAP Realm
        'saml2': 'disabled'
    },
    headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'DataServiceVersion': '2.0',
        'Accept': 'application/json'
    }
}));

client.interceptors.request.use(request => {
    console.log('[DEBUG] Final URL to SAP:', client.getUri(request));
    return request;
});

// --- Routes ---

// Example GET Route
app.get('/api/get-data', async (req, res) => {
    try {
        // Clear any stale session cookies from verify-otp to prevent SAP session collision
        jar.removeAllCookiesSync();

        const loginId = req.query.loginId || req.query.empId || '00009021'; // Default if not provided

        // Use GET_ENTITYSET with filter as requested by the user
        // We append the query manually because Axios encodes spaces as '+' which breaks SAP OData $filter
        const url = `${SAP_BASE_URL}/ClaimHeaderSet?$filter=LoginId%20eq%20'${loginId}'&$format=json`;
        const response = await client.get(url);

        res.json(response.data);
    } catch (error) {
        console.error('Error in GET /api/get-data:', error?.response?.data || error.message);
        res.status(500).json({ error: 'Failed to fetch data from SAP' });
    }
});

app.get('/api/get-expense-types', async (req, res) => {
    try {
        // Clear any stale session cookies to prevent SAP session collision
        jar.removeAllCookiesSync();

        const response = await client.get(`${SAP_BASE_URL}/ExptypeSet`, {
            params: {
                $format: 'json'
            }
        });
        res.json(response.data);
    } catch (error) {
        console.error('Error in GET /api/get-expense-types:', error?.response?.data || error.message);
        res.status(500).json({ error: 'Failed to fetch expense types from SAP' });
    }
});

// Call SAP LoginSet to generate/send OTP using GET_ENTITY
app.get('/api/send-otp', async (req, res) => {
    try {
        // Now getting loginId from frontend
        const loginId = req.query.loginId || req.query.empId;
        if (!loginId) {
            return res.status(400).json({ error: 'loginId is required' });
        }

        // Calling LoginSet using explicit LoginId key to perfectly match the ABAP property
        const response = await client.get(`${SAP_BASE_URL}/LoginSet(LoginId='${loginId}')`, {
            params: {
                $format: 'json'
            }
        });

        res.json(response.data);
    } catch (error) {
        console.error('Error in GET /api/send-otp:', error?.response?.data || error.message);
        res.status(500).json({ error: 'Failed to send OTP via SAP LoginSet' });
    }
});

// Call SAP LoginSet to Verify OTP (Using POST)
app.post('/api/verify-otp', async (req, res) => {
    try {
        const { loginId, otp, email } = req.body;
        if (!loginId || !otp) {
            return res.status(400).json({ error: 'loginId and otp are required' });
        }

        // Construct the verification payload using LoginId
        const payload = {
            LoginId: loginId,
            Otp: otp,
            Email: email || "",
        };

        // Fetch CSRF token
        const csrfRes = await client.get(SAP_BASE_URL, { headers: { 'X-CSRF-Token': 'Fetch' } });
        const csrfToken = csrfRes.headers['x-csrf-token'];

        // POST to LoginSet for verification
        const response = await client.post(`${SAP_BASE_URL}/LoginSet`, payload, {
            headers: {
                'X-CSRF-Token': csrfToken,
                'Content-Type': 'application/json'
            }
        });

        res.json(response.data);
    } catch (error) {
        console.error('Error in POST /api/verify-otp:', error?.response?.data || error.message);
        res.status(500).json({ error: 'Failed to verify OTP in SAP' });
    }
});

// Example POST Route (Now accepting multipart/form-data)
app.post('/api/submit', upload.any(), async (req, res) => {
    try {
        // 1. Make a GET request to fetch the CSRF Token and initialize the session
        const csrfResponse = await client.get(`${SAP_BASE_URL}`, {
            headers: {
                'X-CSRF-Token': 'Fetch'
            }
        });

        // Extract the CSRF token from the response headers
        const csrfToken = csrfResponse.headers['x-csrf-token'];

        if (!csrfToken) {
            throw new Error('CSRF Token not found in the response');
        }

        // 2. Parse the JSON data sent from the mobile app
        let postData;
        try {
            // Expo app should send 'claimData' as a stringified JSON field
            postData = JSON.parse(req.body.claimData);
        } catch (e) {
            return res.status(400).json({ error: 'Missing or invalid claimData JSON in form body' });
        }

        // 3. Attach any uploaded files to their respective line items
        // Expo should send files with field names like 'receipt_0', 'receipt_1' matching the index in CLAIMNAV
        if (req.files && req.files.length > 0) {
            req.files.forEach(file => {
                const match = file.fieldname.match(/receipt_(\d+)/);
                if (match) {
                    const index = parseInt(match[1], 10);
                    if (postData.CLAIMNAV && postData.CLAIMNAV[index]) {
                        // Inject the file data as Base64 for SAP
                        postData.CLAIMNAV[index].Value = file.buffer.toString('base64');
                        postData.CLAIMNAV[index].Mimetype = file.mimetype;
                        postData.CLAIMNAV[index].Filename = file.originalname;
                    }
                }
            });
        }

        // 4. Make the actual POST request to SAP
        const response = await client.post(`${SAP_BASE_URL}/ClaimHeaderSet`, postData, {
            headers: {
                'X-CSRF-Token': csrfToken
            }
        });

        res.json(response.data);
    } catch (error) {
        console.error('\n--- SAP ERROR ---');
        console.error(error?.response?.data?.error?.message?.value || error?.response?.data || error.message);
        console.error('-----------------\n');
        res.status(500).json(error?.response?.data || { error: 'Failed to submit data to SAP' });
    }
});

// --- Approve or Reject Claim via PUT ---
app.put('/api/approve-claim/:id', async (req, res) => {
    try {
        const claimId = req.params.id;
        const { putData } = req.body;

        // Clear any stale session cookies to prevent SAP session collision
        jar.removeAllCookiesSync(); 

        // Fetch CSRF token
        const csrfRes = await client.get(SAP_BASE_URL, { headers: { 'X-CSRF-Token': 'Fetch' } });
        const csrfToken = csrfRes.headers['x-csrf-token'];

        // PUT to ClaimHeaderSet('ClaimId')
        const response = await client.put(`${SAP_BASE_URL}/ClaimHeaderSet('${claimId}')`, putData, {
            headers: {
                'X-CSRF-Token': csrfToken,
                'Content-Type': 'application/json'
            }
        });
        
        res.json({ success: true, data: response.data });
    } catch (error) {
        const sapErrorMsg = error?.response?.data?.error?.message?.value || error.message || 'Unknown SAP Error';
        console.error('\n--- SAP APPROVAL ERROR ---');
        console.error(sapErrorMsg);
        console.error('--------------------------\n');
        res.status(500).json({ error: sapErrorMsg });
    }
});

// --- Start Server ---
app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});
