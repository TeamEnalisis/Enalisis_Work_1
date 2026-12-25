// ================================================================
// Enalisis — Cloudflare Worker Entry Point
// ================================================================

import { corsResponse, errorResponse, jsonResponse, withHeaders } from './lib/response.js';

// Public handlers
import {
  handleApps, handleServices, handleProducts, handleNewsletters, handlePublications,
  handleJobs, handleHero, handleSettings,
  handlePublicImage,
} from './handlers/public.js';

// Form handlers
import { handleSubscribe, handleApply } from './handlers/forms.js';

// Employee portal handlers
import {
  employeeLogin, employeeLogout, getLeadershipProfile, getTeam,
  getChat, sendChat,
  getDocuments, uploadDocument, downloadDocument, deleteDocument,
} from './handlers/employee.js';

// Admin handlers
import {
  adminLogin, adminLogout,
  adminServices, adminProducts, adminApps, adminNewsletters, adminPublications, adminJobs,
  adminApplications, adminSubscribers,
  adminEmployees, adminSettings, adminAuditLogs,
} from './handlers/admin.js';

export default {
  async fetch(request, env, ctx) {
    // ── CORS preflight ──────────────────────────────────────
    if (request.method === 'OPTIONS') {
      return corsResponse(request, env);
    }

    const url      = new URL(request.url);
    const method   = request.method;

    const rawPath  = url.pathname.replace(/^\/api\/?/, '');
    const segments = rawPath.split('/').filter(Boolean);
    const [r0, r1, r2, r3] = segments;

    try {
      let response;

      // ================================================================
      // PUBLIC ROUTES
      // ================================================================

      if (r0 === 'apps' && method === 'GET') {
        response = await handleApps(request, env, r1 || null);
      }
      else if (r0 === 'settings' && method === 'GET') {
        response = await handleSettings(request, env);
      }
      else if (r0 === 'hero' && method === 'GET') {
        response = await handleHero(request, env);
      }
      else if (r0 === 'image' && method === 'GET') {
        response = await handlePublicImage(request, env);
      }
      else if (r0 === 'services' && method === 'GET') {
        response = await handleServices(request, env, r1 || null);
      }
      else if (r0 === 'products' && method === 'GET') {
        response = await handleProducts(request, env, r1 || null);
      }
      else if (r0 === 'newsletters' && method === 'GET') {
        response = await handleNewsletters(request, env, r1 || null);
      }
      else if (r0 === 'jobs' && method === 'GET') {
        response = await handleJobs(request, env, r1 || null);
      }
      else if (r0 === 'publications' && method === 'GET') {
        response = await handlePublications(request, env, r1 || null);
      }
      else if (r0 === 'subscribe' && method === 'POST') {
        response = await handleSubscribe(request, env);
      }
      else if (r0 === 'apply' && method === 'POST') {
        response = await handleApply(request, env);
      }

      // ================================================================
      // EMPLOYEE PORTAL ROUTES
      // ================================================================

      else if (r0 === 'leadership' && r1 === 'profile' && method === 'GET') {
        response = await getLeadershipProfile(request, env);
      }
      else if (r0 === 'employee') {
        if (r1 === 'login' && method === 'POST') {
          response = await employeeLogin(request, env);
        }
        else if (r1 === 'logout' && method === 'POST') {
          response = await employeeLogout(request, env);
        }
        else if (r1 === 'team' && method === 'GET') {
          response = await getTeam(request, env);
        }
        else if (r1 === 'chat' && method === 'GET') {
          response = await getChat(request, env);
        }
        else if (r1 === 'chat' && method === 'POST') {
          response = await sendChat(request, env);
        }
        else if (r1 === 'documents') {
          if (method === 'GET' && !r2) {
            response = await getDocuments(request, env);
          }
          else if (method === 'POST' && !r2) {
            response = await uploadDocument(request, env);
          }
          else if (method === 'GET' && r2 && r3 === 'download') {
            response = await downloadDocument(request, env, r2);
          }
          else if (method === 'DELETE' && r2) {
            response = await deleteDocument(request, env, r2);
          }
          else {
            response = errorResponse('Not found', 404, null, request, env);
          }
        }
        else {
          response = errorResponse('Not found', 404, null, request, env);
        }
      }

      // ================================================================
      // ADMIN ROUTES
      // ================================================================

      else if (r0 === 'admin') {
        if (r1 === 'login' && method === 'POST') {
          response = await adminLogin(request, env);
        }
        else if (r1 === 'logout' && method === 'POST') {
          response = await adminLogout(request, env);
        }
        else if (r1 === 'services') {
          response = await adminServices(request, env, r2 || null);
        }
        else if (r1 === 'products') {
          response = await adminProducts(request, env, r2 || null);
        }
        else if (r1 === 'apps') {
          response = await adminApps(request, env, r2 || null);
        }
        else if (r1 === 'newsletters') {
          response = await adminNewsletters(request, env, r2 || null);
        }
        else if (r1 === 'publications') {
          response = await adminPublications(request, env, r2 || null);
        }
        else if (r1 === 'jobs') {
          response = await adminJobs(request, env, r2 || null);
        }
        else if (r1 === 'applications') {
          response = await adminApplications(request, env, r2 || null);
        }
        else if (r1 === 'subscribers') {
          response = await adminSubscribers(request, env);
        }
        else if (r1 === 'employees') {
          response = await adminEmployees(request, env, r2 || null);
        }
        else if (r1 === 'settings') {
          response = await adminSettings(request, env);
        }
        else if (r1 === 'audit-logs') {
          response = await adminAuditLogs(request, env);
        }
        else {
          response = errorResponse('Not found', 404, null, request, env);
        }
      }

      // ================================================================
      // TEST ENDPOINT
      // ================================================================
      else if (r0 === 'test' && method === 'GET') {
        response = jsonResponse({
          status: 'ok',
          message: 'Enalisis API is running!',
          timestamp: new Date().toISOString(),
          environment: env.ENVIRONMENT || 'production',
          endpoints: {
            public: ['/api/services', '/api/products', '/api/jobs', '/api/newsletters'],
            auth: ['/api/employee/login', '/api/admin/login']
          }
        }, 200, request, env);
      }

      // ── 404 catch-all ───────────────────────────────────────
      else {
        response = errorResponse(`Route not found: ${method} /api/${r0 || ''}`, 404, null, request, env);
      }

      // Apply CORS + security headers
      return withHeaders(() => Promise.resolve(response))(request, env, ctx);

    } catch (e) {
      console.error('Unhandled Worker error:', e);
      return errorResponse('Internal server error', 500, null, request, env);
    }
  },
};
