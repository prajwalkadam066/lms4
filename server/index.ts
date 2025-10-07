import express from 'express';
import cors from 'cors';
import pkg from 'pg';
const { Pool } = pkg;
import { createServer } from "http";
import { setupVite } from "./vite";
import bcrypt from 'bcrypt';

const app = express();
const server = createServer(app);
const PORT = parseInt(process.env.PORT || '5013', 10);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// PostgreSQL database configuration
const dbConfig = {
  connectionString: process.env.DATABASE_URL,
};

let db: pkg.Pool;

// Initialize database connection
async function initDatabase() {
  try {
    db = new Pool(dbConfig);

    // Test the connection
    const client = await db.connect();
    console.log('✅ Connected to PostgreSQL database');
    console.log(`   Database: ${process.env.PGDATABASE}`);
    client.release();
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    console.warn('⚠️  Server will continue without database connection.');
  }
}

// Health check endpoints (support both /api and /lms/api)
app.get('/api', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'API is running',
    timestamp: new Date().toISOString()
  });
});

app.get('/lms/api', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'API is running',
    timestamp: new Date().toISOString()
  });
});

// Auth endpoints
app.post('/lms/api/auth/login', async (req, res) => {
  try {
    const { username, password, email } = req.body;
    
    // Support both username and email login
    const loginField = email || username;
    
    if (!loginField || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email/Username and password are required' 
      });
    }

    // Query user from database
    const result = await db.query(
      'SELECT * FROM users WHERE email = $1',
      [loginField]
    );

    const users = result.rows;
    
    if (users.length === 0) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    const user = users[0];
    
    // Verify password using bcrypt
    const passwordMatch = await bcrypt.compare(password, user.password);
    
    if (!passwordMatch) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        role: user.role
      },
      token: 'session_token_' + user.id
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Legacy /api/auth/login for backward compatibility
app.post('/api/auth/login', async (req, res) => {
  try {
    console.log('🔐 Login attempt received:', { body: req.body });
    const { username, password, email } = req.body;
    
    // Support both username and email login
    const loginField = email || username;
    
    console.log('🔐 Login field:', loginField, 'Password length:', password?.length);
    
    if (!loginField || !password) {
      console.log('❌ Missing credentials');
      return res.status(400).json({ 
        success: false, 
        message: 'Email/Username and password are required' 
      });
    }

    if (!db) {
      console.log('❌ Database not connected');
      return res.status(500).json({ 
        success: false, 
        message: 'Database not available' 
      });
    }

    // Query user from database  
    console.log('🔍 Querying database for email:', loginField);
    const result = await db.query(
      'SELECT * FROM users WHERE email = $1',
      [loginField]
    );

    const users = result.rows;
    
    if (users.length === 0) {
      console.log('❌ User not found');
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    const user = users[0];
    
    // Verify password using bcrypt
    console.log('🔍 Verifying password...');
    const passwordMatch = await bcrypt.compare(password, user.password);
    
    if (!passwordMatch) {
      console.log('❌ Password mismatch');
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    console.log('✅ Login successful for user:', user.email);
    res.json({
      success: true,
      message: 'Login successful',
      data: {
        id: user.id,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Get user profile
app.get('/api/auth/me', async (req, res) => {
  try {
    // For now, return a test user - in production, this would validate JWT token
    res.json({
      success: true,
      data: {
        id: 1,
        username: 'admin',
        email: 'admin@example.com',
        role: 'admin'
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Licenses endpoints
app.get('/api/licenses', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM licenses ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get licenses error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Clients endpoints
app.get('/api/clients', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM clients ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get clients error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// /lms/api versions of all endpoints
app.get('/lms/api/auth/me', async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        id: 1,
        username: 'admin',
        email: 'admin@example.com',
        role: 'admin'
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

app.get('/lms/api/licenses', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM licenses ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get licenses error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

app.get('/lms/api/clients', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM clients ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Get clients error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

app.get('/lms/api/dashboard/stats', async (req, res) => {
  try {
    // Get basic stats
    const totalLicensesResult = await db.query(
      'SELECT COUNT(*) as count FROM licenses'
    );
    
    const totalClientsResult = await db.query(
      'SELECT COUNT(*) as count FROM clients'
    );
    
    const activeLicensesResult = await db.query(
      'SELECT COUNT(*) as count FROM licenses WHERE status = $1',
      ['active']
    );
    
    const expiredLicensesResult = await db.query(
      'SELECT COUNT(*) as count FROM licenses WHERE status = $1',
      ['expired']
    );

    const totalLicenses = totalLicensesResult.rows[0];
    const totalClients = totalClientsResult.rows[0];
    const activeLicenses = activeLicensesResult.rows[0];
    const expiredLicenses = expiredLicensesResult.rows[0];

    res.json({
      success: true,
      data: {
        totalLicenses: parseInt(totalLicenses.count),
        totalClients: parseInt(totalClients.count),
        activeLicenses: parseInt(activeLicenses.count),
        expiredLicenses: parseInt(expiredLicenses.count)
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Dashboard stats endpoint
app.get('/api/dashboard/stats', async (req, res) => {
  try {
    // Get basic stats
    const totalLicensesResult = await db.query(
      'SELECT COUNT(*) as count FROM licenses'
    );
    
    const totalClientsResult = await db.query(
      'SELECT COUNT(*) as count FROM clients'
    );
    
    const activeLicensesResult = await db.query(
      'SELECT COUNT(*) as count FROM licenses WHERE status = $1',
      ['active']
    );
    
    const expiredLicensesResult = await db.query(
      'SELECT COUNT(*) as count FROM licenses WHERE status = $1',
      ['expired']
    );

    const totalLicenses = totalLicensesResult.rows[0];
    const totalClients = totalClientsResult.rows[0];
    const activeLicenses = activeLicensesResult.rows[0];
    const expiredLicenses = expiredLicensesResult.rows[0];

    res.json({
      success: true,
      data: {
        totalLicenses: parseInt(totalLicenses.count),
        totalClients: parseInt(totalClients.count),
        activeLicenses: parseInt(activeLicenses.count),
        expiredLicenses: parseInt(expiredLicenses.count)
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Start server
async function startServer() {
  try {
    await initDatabase();
    
    // Setup Vite in development
    if (process.env.NODE_ENV !== "production") {
      await setupVite(app, server);
    } else {
      // In production, serve static files
      app.use(express.static("dist"));
    }
    
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
      console.log(`📊 API endpoints available at http://0.0.0.0:${PORT}/lms/api`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();