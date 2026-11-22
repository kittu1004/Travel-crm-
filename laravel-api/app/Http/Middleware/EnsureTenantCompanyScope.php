<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Enforces strict tenant data isolation using authenticated user's company_id.
 * Prevents any travel company user from reading or modifying another tenant's records.
 */
class EnsureTenantCompanyScope
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user('sanctum');

        if (! $user || empty($user->company_id)) {
            return response()->json(['error' => 'Tenant authentication required.'], 401);
        }

        // Reject any forged company_id parameter in query string, route, or JSON body
        $requestedCompanyId = $request->input('company_id') ?? $request->route('company_id');
        if ($requestedCompanyId !== null && (int) $requestedCompanyId !== (int) $user->company_id) {
            DB::table('audit_logs')->insert([
                'actor_type' => 'tenant_user',
                'actor_id' => $user->id,
                'actor_email' => $user->email,
                'company_id' => $user->company_id,
                'action' => 'CROSS_TENANT_ACCESS_BLOCKED',
                'resource_type' => 'tenant_api',
                'resource_id' => (string) $requestedCompanyId,
                'details' => "Blocked attempt by company {$user->company_id} to access company {$requestedCompanyId}",
                'ip_address' => $request->ip(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json(['error' => 'Forbidden: cross-company tenant access denied.'], 403);
        }

        // Bind immutable company_id onto the request for downstream controllers & Eloquent scopes
        $request->attributes->set('tenant_company_id', (int) $user->company_id);

        return $next($request);
    }
}
