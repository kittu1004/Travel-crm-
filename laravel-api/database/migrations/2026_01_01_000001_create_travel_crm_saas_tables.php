<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Travel CRM SaaS — Master Admin & Multi-Tenant Schema Migration
 * Indexed to scale cleanly to 500+ travel companies and 2,500+ users.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('admins', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('email', 160)->unique();
            $table->string('password'); // Hash::make() bcrypt/argon2id
            $table->enum('role', ['super_admin', 'operations_admin', 'billing_admin', 'support_admin'])->default('operations_admin');
            $table->enum('status', ['Active', 'Suspended'])->default('Active');
            $table->timestamp('last_login_at')->nullable();
            $table->timestamps();
        });

        Schema::create('subscription_plans', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();
            $table->string('name', 80);
            $table->string('tier', 50);
            $table->unsignedInteger('price_monthly')->default(0);
            $table->unsignedInteger('price_six_months')->default(0);
            $table->unsignedInteger('price_yearly')->default(0);
            $table->unsignedInteger('duration_days')->default(30);
            $table->unsignedInteger('max_users')->default(5);
            $table->unsignedInteger('max_vehicles')->default(25);
            $table->json('features_json')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('companies', function (Blueprint $table) {
            $table->id();
            $table->string('company_code', 30)->unique();
            $table->string('company_name', 150);
            $table->string('owner_name', 120);
            $table->string('mobile_number', 25);
            $table->string('email_address', 160)->unique();
            $table->string('address', 255)->nullable();
            $table->string('subscription_plan', 80)->default('Free Trial');
            $table->date('subscription_start_date');
            $table->date('subscription_expiry_date');
            $table->enum('account_status', ['Active', 'Trial', 'Expired', 'Suspended'])->default('Trial');
            $table->unsignedInteger('bookings_count')->default(0);
            $table->timestamps();

            $table->index(['account_status', 'subscription_expiry_date']);
        });

        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('email', 160)->unique();
            $table->string('mobile_number', 25);
            $table->string('password');
            $table->string('role', 60)->default('Fleet Manager');
            $table->enum('status', ['Active', 'Inactive'])->default('Active');
            $table->timestamp('last_login_at')->nullable();
            $table->timestamps();

            $table->index(['company_id', 'status']);
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('plan_id')->nullable()->constrained('subscription_plans')->nullOnDelete();
            $table->string('plan_name', 80);
            $table->string('billing_cycle', 30)->default('Monthly');
            $table->unsignedInteger('amount_inr')->default(0);
            $table->date('start_date');
            $table->date('expiry_date');
            $table->enum('status', ['Active', 'Trial', 'Expired', 'Cancelled'])->default('Active');
            $table->boolean('auto_renew')->default(true);
            $table->string('coupon_code', 40)->nullable();
            $table->timestamps();

            $table->index(['company_id', 'status', 'expiry_date']);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->string('receipt_number', 40)->unique();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('subscription_id')->nullable()->constrained('subscriptions')->nullOnDelete();
            $table->string('plan_name', 80);
            $table->unsignedInteger('amount_inr');
            $table->string('payment_method', 40)->default('UPI');
            $table->string('transaction_ref', 80)->nullable();
            $table->enum('status', ['Successful', 'Failed', 'Pending', 'Refunded'])->default('Pending');
            $table->unsignedInteger('refund_amount')->default(0);
            $table->string('refund_reason', 255)->nullable();
            $table->timestamp('paid_at')->useCurrent();
            $table->timestamps();

            $table->index(['company_id', 'status', 'paid_at']);
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_number', 40)->unique();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->foreignId('payment_id')->nullable()->constrained('payments')->nullOnDelete();
            $table->unsignedInteger('subtotal_inr');
            $table->unsignedInteger('gst_inr')->default(0);
            $table->unsignedInteger('total_inr');
            $table->enum('status', ['Paid', 'Unpaid', 'Void'])->default('Paid');
            $table->date('issued_date');
            $table->date('due_date');
            $table->timestamps();

            $table->index(['company_id', 'status']);
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('company_id')->nullable()->constrained('companies')->cascadeOnDelete();
            $table->string('title', 160);
            $table->text('message');
            $table->string('category', 50)->default('System');
            $table->string('channel', 50)->default('In-App & Email');
            $table->string('status', 30)->default('Sent');
            $table->timestamps();

            $table->index(['company_id', 'created_at']);
        });

        Schema::create('support_tickets', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_number', 40)->unique();
            $table->foreignId('company_id')->constrained('companies')->cascadeOnDelete();
            $table->string('requester_email', 160);
            $table->string('subject', 180);
            $table->text('description')->nullable();
            $table->enum('priority', ['Low', 'Medium', 'High', 'Urgent'])->default('Medium');
            $table->enum('status', ['Open', 'In Progress', 'Resolved', 'Closed'])->default('Open');
            $table->string('assigned_to', 100)->nullable();
            $table->text('resolution_notes')->nullable();
            $table->timestamps();

            $table->index(['company_id', 'status']);
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->string('actor_type', 40);
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('actor_email', 160)->nullable();
            $table->unsignedBigInteger('company_id')->nullable()->index();
            $table->string('action', 100)->index();
            $table->string('resource_type', 60);
            $table->string('resource_id', 60)->nullable();
            $table->text('details')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
        });

        Schema::create('login_history', function (Blueprint $table) {
            $table->id();
            $table->string('actor_type', 40);
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('email', 160)->index();
            $table->enum('status', ['Success', 'Failed']);
            $table->string('failure_reason', 200)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('login_history');
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('support_tickets');
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('users');
        Schema::dropIfExists('companies');
        Schema::dropIfExists('subscription_plans');
        Schema::dropIfExists('admins');
    }
};
