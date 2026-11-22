<?php

use Illuminate\Support\Facades\Route;
use App\Http\Middleware\EnsureMasterAdminRole;
use App\Http\Middleware\EnsureTenantCompanyScope;

/**
 * Travel CRM SaaS — Separated Master Admin & Multi-Tenant API Routes
 * Compatible with the Master Admin Dashboard frontend (/public/master-admin/)
 * without breaking existing Travel CRM Website or Android App APIs.
 */

// 1. Public Master Admin Authentication
Route::prefix('master-admin/auth')->middleware('throttle:10,1')->group(function () {
    Route::get('status', [\App\Http\Controllers\MasterAdmin\AuthController::class, 'status']);
    Route::post('bootstrap', [\App\Http\Controllers\MasterAdmin\AuthController::class, 'bootstrap']);
    Route::post('login', [\App\Http\Controllers\MasterAdmin\AuthController::class, 'login']);
});

// 2. Protected Master Admin Routes (Separate Sanctum Guard + RBAC)
Route::prefix('master-admin')
    ->middleware(['auth:master_admin', EnsureMasterAdminRole::class])
    ->group(function () {
        Route::get('auth/me', [\App\Http\Controllers\MasterAdmin\AuthController::class, 'me']);
        Route::post('auth/logout', [\App\Http\Controllers\MasterAdmin\AuthController::class, 'logout']);
        Route::get('dashboard', [\App\Http\Controllers\MasterAdmin\DashboardController::class, 'index']);

        Route::middleware(EnsureMasterAdminRole::class . ':operations_admin,billing_admin')->group(function () {
            Route::apiResource('companies', \App\Http\Controllers\MasterAdmin\CompanyController::class);
            Route::get('users', [\App\Http\Controllers\MasterAdmin\UserController::class, 'index']);
            Route::post('users', [\App\Http\Controllers\MasterAdmin\UserController::class, 'store']);
            Route::patch('users/{id}/status', [\App\Http\Controllers\MasterAdmin\UserController::class, 'toggleStatus']);
            Route::delete('users/{id}', [\App\Http\Controllers\MasterAdmin\UserController::class, 'destroy']);
        });

        Route::middleware(EnsureMasterAdminRole::class . ':billing_admin')->group(function () {
            Route::get('subscriptions', [\App\Http\Controllers\MasterAdmin\SubscriptionController::class, 'index']);
            Route::post('subscriptions/{id}/upgrade', [\App\Http\Controllers\MasterAdmin\SubscriptionController::class, 'upgrade']);
            Route::post('subscriptions/{id}/renew', [\App\Http\Controllers\MasterAdmin\SubscriptionController::class, 'renew']);
            Route::post('subscriptions/{id}/cancel', [\App\Http\Controllers\MasterAdmin\SubscriptionController::class, 'cancel']);
            Route::post('subscriptions/{id}/notify-expiry', [\App\Http\Controllers\MasterAdmin\SubscriptionController::class, 'notifyExpiry']);
            Route::apiResource('plans', \App\Http\Controllers\MasterAdmin\PlanController::class)->only(['index', 'store', 'update']);
            Route::get('payments', [\App\Http\Controllers\MasterAdmin\PaymentController::class, 'index']);
            Route::post('payments/{id}/refund', [\App\Http\Controllers\MasterAdmin\PaymentController::class, 'refund']);
        });

        Route::get('reports', [\App\Http\Controllers\MasterAdmin\ReportController::class, 'index']);
        Route::get('notifications', [\App\Http\Controllers\MasterAdmin\NotificationController::class, 'index']);
        Route::post('notifications', [\App\Http\Controllers\MasterAdmin\NotificationController::class, 'store']);
        Route::delete('notifications/{id}', [\App\Http\Controllers\MasterAdmin\NotificationController::class, 'destroy']);
        Route::get('tickets', [\App\Http\Controllers\MasterAdmin\TicketController::class, 'index']);
        Route::post('tickets', [\App\Http\Controllers\MasterAdmin\TicketController::class, 'store']);
        Route::patch('tickets/{id}', [\App\Http\Controllers\MasterAdmin\TicketController::class, 'update']);

        Route::middleware(EnsureMasterAdminRole::class . ':super_admin')->group(function () {
            Route::get('settings', [\App\Http\Controllers\MasterAdmin\SettingController::class, 'index']);
            Route::put('settings', [\App\Http\Controllers\MasterAdmin\SettingController::class, 'update']);
            Route::post('admins', [\App\Http\Controllers\MasterAdmin\AdminController::class, 'store']);
            Route::get('security-logs', [\App\Http\Controllers\MasterAdmin\SecurityLogController::class, 'index']);
            Route::get('backup', [\App\Http\Controllers\MasterAdmin\BackupController::class, 'export']);
        });
    });

// 3. Tenant-Isolated Travel CRM API (strict company_id enforcement)
Route::prefix('tenant')->group(function () {
    Route::post('auth/login', [\App\Http\Controllers\Tenant\AuthController::class, 'login'])->middleware('throttle:15,1');

    Route::middleware(['auth:sanctum', EnsureTenantCompanyScope::class])->group(function () {
        Route::get('records', [\App\Http\Controllers\Tenant\RecordController::class, 'index']);
    });
});

// 4. Live CRM Snapshot Sync from Travel CRM Website & Android App
Route::post('sync/crm-snapshot', [\App\Http\Controllers\Sync\CrmSnapshotSyncController::class, 'store'])
    ->middleware('throttle:30,1');
