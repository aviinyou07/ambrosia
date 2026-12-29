import { pool } from '../config/db.js';

/**
 * Idempotent schema upgrades applied on boot so live databases created from
 * earlier schema.sql versions stay compatible without dropping tables.
 */
export const ensureSchemaMigrations = async (): Promise<void> => {
  const statements = [
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 1`,
    `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE`,
    `ALTER TABLE coupons ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()`,
    `ALTER TABLE coupons ADD COLUMN IF NOT EXISTS max_discount_amount NUMERIC(10, 2)`,
    `ALTER TABLE coupons ADD COLUMN IF NOT EXISTS starts_at TIMESTAMP WITH TIME ZONE`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(50)`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_order_id VARCHAR(100)`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS razorpay_payment_id VARCHAR(100)`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_carrier VARCHAR(100)`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number VARCHAR(100)`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP WITH TIME ZONE`,
    `ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancellation_reason VARCHAR(255)`,
    `ALTER TABLE return_requests ADD COLUMN IF NOT EXISTS admin_notes TEXT`,
    `ALTER TABLE return_requests ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(10, 2)`,
    `ALTER TABLE return_requests ADD COLUMN IF NOT EXISTS pickup_tracking VARCHAR(100)`,
    `ALTER TABLE categories ADD COLUMN IF NOT EXISTS subcategories JSONB DEFAULT '[]'::jsonb`,
    `ALTER TABLE products ADD COLUMN IF NOT EXISTS placements JSONB DEFAULT '[]'::jsonb`,
    `UPDATE products SET placements = '["featured_grid"]'::jsonb WHERE is_featured = true AND (placements IS NULL OR placements = '[]'::jsonb)`,
    `CREATE TABLE IF NOT EXISTS site_sections (
      key VARCHAR(100) PRIMARY KEY,
      title VARCHAR(255),
      data JSONB NOT NULL DEFAULT '{}'::jsonb,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS faqs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      display_order INT DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS blog_posts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title VARCHAR(255) NOT NULL,
      slug VARCHAR(255) UNIQUE NOT NULL,
      category VARCHAR(100),
      excerpt TEXT,
      content TEXT,
      image_url TEXT,
      read_time VARCHAR(50),
      published_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS email_otps (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email VARCHAR(150) NOT NULL,
      purpose VARCHAR(40) NOT NULL,
      code_hash VARCHAR(255) NOT NULL,
      attempts INT NOT NULL DEFAULT 0,
      expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
      consumed_at TIMESTAMP WITH TIME ZONE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS pending_checkouts (
      razorpay_order_id VARCHAR(100) PRIMARY KEY,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      customer_name VARCHAR(150) NOT NULL,
      customer_email VARCHAR(150) NOT NULL,
      customer_phone VARCHAR(50) NOT NULL,
      shipping_address JSONB NOT NULL,
      items JSONB NOT NULL,
      coupon_code VARCHAR(50),
      subtotal NUMERIC(10, 2) NOT NULL,
      discount NUMERIC(10, 2) DEFAULT 0,
      shipping_fee NUMERIC(10, 2) DEFAULT 0,
      total NUMERIC(10, 2) NOT NULL,
      payment_method VARCHAR(50) DEFAULT 'Razorpay',
      status VARCHAR(30) NOT NULL DEFAULT 'pending',
      expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS user_addresses (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      full_name VARCHAR(150) NOT NULL,
      phone VARCHAR(50) NOT NULL,
      street TEXT NOT NULL,
      city VARCHAR(100) NOT NULL,
      state VARCHAR(100) NOT NULL,
      pincode VARCHAR(20) NOT NULL,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      email VARCHAR(150) UNIQUE NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      subscribed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS contact_inquiries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(150) NOT NULL,
      email VARCHAR(150) NOT NULL,
      phone VARCHAR(50),
      message TEXT NOT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'new',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS wishlists (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE(user_id, product_id)
    )`,
    `CREATE TABLE IF NOT EXISTS product_reviews (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      reviewer_name VARCHAR(150) NOT NULL,
      rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      title VARCHAR(150),
      comment TEXT NOT NULL,
      is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
      is_approved BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE TABLE IF NOT EXISTS inventory_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      product_id UUID REFERENCES products(id) ON DELETE SET NULL,
      previous_stock INT NOT NULL,
      new_stock INT NOT NULL,
      delta INT NOT NULL,
      reason VARCHAR(100),
      changed_by VARCHAR(150),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )`,
    `CREATE INDEX IF NOT EXISTS idx_email_otps_lookup ON email_otps(LOWER(email), purpose, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(LOWER(customer_email))`,
    `CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON orders(razorpay_order_id)`,
    `CREATE INDEX IF NOT EXISTS idx_blog_posts_slug ON blog_posts(slug)`,
    `CREATE INDEX IF NOT EXISTS idx_faqs_order ON faqs(display_order)`,
    `CREATE INDEX IF NOT EXISTS idx_user_addresses_user ON user_addresses(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_reviews_product ON product_reviews(product_id, created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS idx_inventory_logs_variant ON inventory_logs(variant_id, created_at DESC)`,
    `INSERT INTO site_sections (key, title, data, is_active) VALUES (
      'navigation',
      'Navigation Menu',
      '{"prefix_links":[{"label":"New Arrivals","href":"/collections/new-arrivals"},{"label":"Bestsellers","href":"/collections/bestsellers"}],"include_categories":true,"suffix_links":[{"label":"Raise Return / Exchange","href":"/returns/raise"},{"label":"Sale","href":"/collections/sale"}]}'::jsonb,
      true
    ) ON CONFLICT (key) DO NOTHING`,
  ];

  for (const sql of statements) {
    try {
      await pool.query(sql);
    } catch (error: any) {
      console.warn('[migrate] non-fatal schema migration warning:', error?.message || error);
    }
  }
};
