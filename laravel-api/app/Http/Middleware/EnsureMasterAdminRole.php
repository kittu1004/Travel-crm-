<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Protects Master Admin API routes separately from tenant users using a dedicated guard & RBAC roles.
 */
class EnsureMasterAdminRole
{
    public function handle(Request $request, Closure $next, string ...$allowedRoles): Response
    {
        $admin = $request->user('master_admin');

        if (! $admin || $admin->status !== 'Active') {
            return response()->json(['error' => 'Master Admin authentication required.'], 401);
        }

        if ($admin->role !== 'super_admin' && ! empty($allowedRoles) && ! in_array($admin->role, $allowedRoles, true)) {
            return response()->json(['error' => 'Insufficient Master Admin role permissions.'], 403);
        }

        return $next($request);
    }
}
