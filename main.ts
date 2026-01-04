import {initializeDatabase} from './db/datasource.js';
import {authStore} from './store/AuthStore.js';
import {clinicalStore} from './store/ClinicalStore.js';

// Top-level await to ensure DB is ready
console.log('Initializing Application...');
await initializeDatabase();

// Initialize stores (refresh data from DB)
await authStore.init();
await clinicalStore.init();

console.log('Application Initialized');

// Import components (side-effects register custom elements)
import './components/auth-panel.js';
import './components/auth-inspector.js';
import './components/clinical-dashboard.js';
