
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = Number(process.env.PORT) || 3001;

// ======================================
// ENVIRONMENT CONFIGURATION
// ======================================

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase environment variables.');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        persistSession: false,
        autoRefreshToken: false
    }
});

// ======================================
// SECURITY MIDDLEWARE
// ======================================

app.disable('x-powered-by');

app.use(helmet());

const allowedOrigins = (
    process.env.FRONTEND_ORIGIN ||
    'http://127.0.0.1:5500,http://localhost:5500'
).split(',').map(origin => origin.trim()).filter(Boolean);

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error('Origin not allowed.'));
    },
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type']
}));

app.use(express.json({ limit: '10kb' }));

// Limit repeated requests
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many requests. Please try again later.'
    }
});

app.use('/api', apiLimiter);

// ======================================
// INPUT VALIDATION FUNCTIONS
// ======================================

function validateOrderNumber(orderNo) {
    return typeof orderNo === 'string' &&
        /^ORD-\d+$/i.test(orderNo.trim());
}

function parseAmount(amount) {
    if (
        typeof amount !== 'string' &&
        typeof amount !== 'number'
    ) {
        return null;
    }

    const value = String(amount).trim();

    if (!/^\d+(\.\d{1,2})?$/.test(value)) {
        return null;
    }

    const [whole, decimal = ''] = value.split('.');
    const cents = Number(whole + decimal.padEnd(2, '0'));

    return Number.isSafeInteger(cents) ? cents : null;
}

function validateRecipientName(name) {
    return typeof name === 'string' &&
        /^[\p{L}][\p{L}. ]{0,99}$/u.test(name.trim());
}

function validateAccountNumber(accountNo) {
    return typeof accountNo === 'string' &&
        /^09\d{9}$/.test(accountNo.trim());
}

function cleanReferenceNumber(referenceNo) {
    if (typeof referenceNo !== 'string') {
        return null;
    }

    return referenceNo.replace(/\s+/g, '');
}

function validateReferenceNumber(referenceNo) {
    const cleaned = cleanReferenceNumber(referenceNo);

    return cleaned !== null && /^\d{13}$/.test(cleaned);
}

// ======================================
// HEALTH CHECK
// ======================================

app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Cash Me If You Can backend is running.',
        supabaseConfigured: true
    });
});

// ======================================
// DATABASE CONNECTION TEST
// ======================================

app.get('/api/db-test', async (req, res) => {
    try {
        const { error } = await supabase
            .from('payment_claims')
            .select('id')
            .limit(1);

        if (error) {
            console.error('Database test failed:', error.message);

            return res.status(500).json({
                success: false,
                message: 'Database connection test failed.'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Successfully connected to payment_claims!',
            table: 'payment_claims'
        });

    } catch (error) {
        console.error('Database test error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Unable to test database connection.'
        });
    }
});

// ======================================
// PAYMENT VERIFICATION API
// ======================================

app.post('/api/claims/verify', async (req, res) => {
    try {
        if (
            !req.body ||
            typeof req.body !== 'object' ||
            Array.isArray(req.body)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid request body.'
            });
        }

        const {
            orderNumber,
            expectedAmount,
            amountPaid,
            recipientName,
            accountNumber,
            referenceNumber
        } = req.body;

        const errors = {};

        // Required fields
        const requiredFields = {
            orderNumber,
            expectedAmount,
            amountPaid,
            recipientName,
            accountNumber,
            referenceNumber
        };

        for (const [field, value] of Object.entries(requiredFields)) {
            if (
                value === undefined ||
                value === null ||
                String(value).trim() === ''
            ) {
                errors[field] = 'This field is required.';
            }
        }

        // Stop if required fields are missing
        if (Object.keys(errors).length > 0) {
            return res.status(400).json({
                success: false,
                status: 'Rejected',
                message: 'Required fields are missing.',
                errors
            });
        }

        // Check input lengths and types
        if (typeof orderNumber !== 'string' || orderNumber.length > 30) {
            errors.orderNumber = 'Order number must be a string with at most 30 characters.';
        }

        if (typeof recipientName !== 'string' || recipientName.length > 100) {
            errors.recipientName = 'Recipient name must not exceed 100 characters.';
        }

        if (typeof accountNumber !== 'string' || accountNumber.length > 11) {
            errors.accountNumber = 'Account number must contain exactly 11 characters.';
        }

        if (typeof referenceNumber !== 'string' || referenceNumber.length > 30) {
            errors.referenceNumber = 'Reference number input is too long or invalid.';
        }

        // Validate formats only when the types are correct
        if (!errors.orderNumber && !validateOrderNumber(orderNumber)) {
            errors.orderNumber = 'Use ORD- followed by digits.';
        }

        const expectedCents = parseAmount(expectedAmount);
        const paidCents = parseAmount(amountPaid);

        if (expectedCents === null || expectedCents <= 0) {
            errors.expectedAmount = 'Enter a positive amount with up to two decimal places.';
        }

        if (paidCents === null || paidCents <= 0) {
            errors.amountPaid = 'Enter a positive amount with up to two decimal places.';
        }

        if (!errors.recipientName && !validateRecipientName(recipientName)) {
            errors.recipientName = 'Use letters, spaces, and periods only.';
        }

        if (!errors.accountNumber && !validateAccountNumber(accountNumber)) {
            errors.accountNumber = 'Enter an 11-digit number starting with 09.';
        }

        if (!errors.referenceNumber && !validateReferenceNumber(referenceNumber)) {
            errors.referenceNumber = 'Reference number must contain exactly 13 digits.';
        }

        if (Object.keys(errors).length > 0) {
            return res.status(400).json({
                success: false,
                status: 'Rejected',
                message: 'Input validation failed.',
                errors
            });
        }

        const cleanedReference = cleanReferenceNumber(referenceNumber);
        const amountMismatch = expectedCents !== paidCents;

        // Check for an existing reference
        const { data: existing, error: searchError } = await supabase
            .from('payment_claims')
            .select('id')
            .eq('reference_no', cleanedReference)
            .limit(1);

        if (searchError) {
            console.error('Duplicate lookup failed:', searchError.message);

            return res.status(500).json({
                success: false,
                message: 'Unable to check payment reference.'
            });
        }

        if (existing && existing.length > 0) {
            return res.status(409).json({
                success: false,
                status: 'Duplicate',
                message: 'This GCash reference number has already been used.'
            });
        }

        // Prepare database record
        const paymentData = {
            order_no: orderNumber.trim().toUpperCase(),
            reference_no: cleanedReference,
            recipient_name: recipientName.trim(),
            account_no: accountNumber.trim(),
            expected_amount: expectedCents / 100,
            amount_paid: paidCents / 100,
            status: amountMismatch ? 'Mismatch' : 'Verified'
        };

        // Save record
        const { data, error: insertError } = await supabase
            .from('payment_claims')
            .insert([paymentData])
            .select();

        if (insertError) {
            console.error('Payment insertion failed:', insertError.message);

            if (insertError.code === '23505') {
                return res.status(409).json({
                    success: false,
                    status: 'Duplicate',
                    message: 'This reference number has already been recorded.'
                });
            }

            return res.status(500).json({
                success: false,
                message: 'Unable to save payment claim.'
            });
        }

        return res.status(201).json({
            success: true,
            status: amountMismatch ? 'Mismatch' : 'Verified',
            approved: !amountMismatch,
            message: amountMismatch
                ? 'Claim recorded, but amounts do not match. Approval is not allowed.'
                : 'Payment claim passed validation and was saved.',
            data: data[0]
        });

    } catch (error) {
        console.error('Payment verification error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'An unexpected server error occurred.'
        });
    }
});

// ======================================
// TRANSACTION RETRIEVAL API
// ======================================

app.get('/api/transactions', async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('payment_claims')
            .select('*')
            .order('checked_at', { ascending: false })
            .limit(100);

        if (error) {
            console.error('Transaction retrieval failed:', error.message);

            return res.status(500).json({
                success: false,
                message: 'Unable to retrieve transactions.'
            });
        }

        return res.status(200).json({
            success: true,
            count: data.length,
            data
        });

    } catch (error) {
        console.error('Transaction retrieval error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'An unexpected server error occurred.'
        });
    }
});

// ======================================
// ERROR HANDLING
// ======================================

// Invalid JSON
app.use((error, req, res, next) => {
    if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
        return res.status(400).json({
            success: false,
            message: 'Invalid JSON request body.'
        });
    }

    if (error.type === 'entity.too.large') {
        return res.status(413).json({
            success: false,
            message: 'Request body is too large.'
        });
    }

    next(error);
});

// CORS and unexpected errors
app.use((error, req, res, next) => {
    console.error('Server error:', error.message);

    if (error.message === 'Origin not allowed.') {
        return res.status(403).json({
            success: false,
            message: 'This origin is not allowed.'
        });
    }

    return res.status(500).json({
        success: false,
        message: 'An internal server error occurred.'
    });
});

// Unknown routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'API endpoint not found.'
    });
});

// ======================================
// START SERVER
// ======================================

app.listen(PORT, () => {
    console.log(`Backend running at http://localhost:${PORT}`);
    console.log('Supabase client initialized.');
});
