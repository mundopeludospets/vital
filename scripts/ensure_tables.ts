import "dotenv/config";
import mysql from "mysql2/promise";

const databaseUrl = process.env.DATABASE_URL;

export async function ensureTables() {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  console.log("[EnsureTables] Connecting to database...");
  const connection = await mysql.createConnection(databaseUrl);

  async function runSQL(label: string, sql: string) {
    try {
      await connection.query(sql);
      console.log(`[EnsureTables] ✓ ${label}`);
    } catch (err: any) {
      if (err.message.includes("Duplicate column") || err.message.includes("already exists")) {
        console.log(`[EnsureTables] ⊘ ${label} (already exists)`);
      } else {
        console.log(`[EnsureTables] ✗ ${label}: ${err.message}`);
      }
    }
  }

  try {
    // ============================================================
    // 1. USERS
    // ============================================================
    await runSQL("users table", `
      CREATE TABLE IF NOT EXISTS users (
        id int AUTO_INCREMENT NOT NULL,
        openId varchar(64) NOT NULL DEFAULT '',
        username varchar(100),
        passwordHash text,
        name text,
        email varchar(320),
        loginMethod varchar(64),
        role enum('user','admin') NOT NULL DEFAULT 'user',
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        lastSignedIn timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT users_id PRIMARY KEY(id),
        CONSTRAINT users_openId_unique UNIQUE(openId),
        CONSTRAINT users_username_unique UNIQUE(username)
      )
    `);

    // ============================================================
    // 2. SESSIONS
    // ============================================================
    await runSQL("sessions table", `
      CREATE TABLE IF NOT EXISTS sessions (
        id varchar(255) NOT NULL,
        userId int NOT NULL,
        expiresAt timestamp NOT NULL,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT sessions_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 3. CUSTOMERS
    // ============================================================
    await runSQL("customers table", `
      CREATE TABLE IF NOT EXISTS customers (
        id int AUTO_INCREMENT NOT NULL,
        clientNumber varchar(50) NOT NULL,
        name varchar(255) NOT NULL,
        phone varchar(20),
        whatsapp varchar(20),
        zone varchar(100),
        address text,
        latitude varchar(50),
        longitude varchar(50),
        age int,
        gender varchar(30),
        socioeconomicLevel varchar(50),
        sourceChannel enum('facebook','tiktok','marketplace','referral','other') DEFAULT 'other',
        customerType enum('retail','wholesale') NOT NULL DEFAULT 'retail',
        interestHealthFitness int NOT NULL DEFAULT 0,
        interestNaturalFood int NOT NULL DEFAULT 0,
        interestDigestiveIssues int NOT NULL DEFAULT 0,
        lifestyleGym int NOT NULL DEFAULT 0,
        lifestyleVegan int NOT NULL DEFAULT 0,
        lifestyleBiohacking int NOT NULL DEFAULT 0,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT customers_id PRIMARY KEY(id),
        CONSTRAINT customers_clientNumber_unique UNIQUE(clientNumber)
      )
    `);

    // ============================================================
    // 4. PRODUCTS
    // ============================================================
    await runSQL("products table", `
      CREATE TABLE IF NOT EXISTS products (
        id int AUTO_INCREMENT NOT NULL,
        code varchar(50) NOT NULL,
        name varchar(255) NOT NULL,
        category enum('finished_product','raw_material','supplies','insumo') NOT NULL DEFAULT 'finished_product',
        price int NOT NULL,
        salePrice int NOT NULL DEFAULT 0,
        wholesalePrice int NOT NULL DEFAULT 0,
        discountPrice int NOT NULL DEFAULT 0,
        wholesaleDiscountType enum('percentage','fixed') DEFAULT 'percentage',
        wholesaleDiscountValue int NOT NULL DEFAULT 0,
        unit varchar(20) NOT NULL DEFAULT 'unidad',
        presentationQuantity int NOT NULL DEFAULT 1,
        presentationUnit varchar(20) NOT NULL DEFAULT 'unidad',
        presentationVolumeMl int NOT NULL DEFAULT 0,
        presentationWeightGr int NOT NULL DEFAULT 0,
        productionRole enum('none','milk','sugar','culture','bottle','cap','label','packaging','finished_good','other') NOT NULL DEFAULT 'none',
        storageLocation varchar(100),
        supplierName varchar(255),
        productionNotes text,
        status enum('active','production','inactive') NOT NULL DEFAULT 'active',
        imageUrl varchar(500),
        storefrontCategory varchar(100),
        storefrontSubcategory varchar(100),
        description text,
        nutritionalInfo text,
        benefits text,
        isFeatured int DEFAULT 0,
        tags varchar(255),
        inCatalog int DEFAULT 1,
        isVisibleInInventory int DEFAULT 1,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT products_id PRIMARY KEY(id),
        CONSTRAINT products_code_unique UNIQUE(code)
      )
    `);

    // ============================================================
    // 5. INVENTORY
    // ============================================================
    await runSQL("inventory table", `
      CREATE TABLE IF NOT EXISTS inventory (
        id int AUTO_INCREMENT NOT NULL,
        productId int NOT NULL,
        batchNumber varchar(50),
        quantity int NOT NULL DEFAULT 0,
        minStock int NOT NULL DEFAULT 10,
        expiryDate varchar(10),
        lastUpdated timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT inventory_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 6. INVENTORY MOVEMENTS
    // ============================================================
    await runSQL("inventoryMovements table", `
      CREATE TABLE IF NOT EXISTS inventoryMovements (
        id int AUTO_INCREMENT NOT NULL,
        productId int NOT NULL,
        type enum('entry','exit','adjustment') NOT NULL,
        quantity int NOT NULL,
        reason varchar(255),
        notes text,
        userId int,
        orderId int,
        saleId int,
        batchNumber varchar(50),
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT inventoryMovements_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 7. ORDERS
    // ============================================================
    await runSQL("orders table", `
      CREATE TABLE IF NOT EXISTS orders (
        id int AUTO_INCREMENT NOT NULL,
        orderNumber varchar(50) NOT NULL,
        customerId int NOT NULL,
        deliveryPersonId int,
        zone varchar(100),
        status enum('pending','assigned','in_transit','delivered','cancelled','rescheduled') NOT NULL DEFAULT 'pending',
        totalPrice int NOT NULL,
        paymentMethod enum('qr','cash','transfer'),
        paymentStatus enum('pending','completed','failed') NOT NULL DEFAULT 'pending',
        notes text,
        sourceChannel enum('facebook','tiktok','marketplace','referral','other') DEFAULT 'other',
        cancelledBy enum('client','company','system'),
        cancelReason text,
        rescheduleReason text,
        deliveryDate varchar(10),
        deliveryTime varchar(5),
        rescheduleRequested int DEFAULT 0,
        requestedDate varchar(10),
        requestedTime varchar(5),
        cancellationRequested int DEFAULT 0,
        cancellationReason text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        deliveredAt timestamp NULL,
        CONSTRAINT orders_id PRIMARY KEY(id),
        CONSTRAINT orders_orderNumber_unique UNIQUE(orderNumber)
      )
    `);

    // ============================================================
    // 8. ORDER ITEMS
    // ============================================================
    await runSQL("orderItems table", `
      CREATE TABLE IF NOT EXISTS orderItems (
        id int AUTO_INCREMENT NOT NULL,
        orderId int NOT NULL,
        productId int NOT NULL,
        pricingType enum('unit','wholesale','discount') NOT NULL DEFAULT 'unit',
        quantity int NOT NULL,
        price int NOT NULL,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT orderItems_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 9. PAYMENTS
    // ============================================================
    await runSQL("payments table", `
      CREATE TABLE IF NOT EXISTS payments (
        id int AUTO_INCREMENT NOT NULL,
        orderId int NOT NULL,
        amount int NOT NULL,
        method enum('qr','cash','transfer') NOT NULL,
        status enum('pending','completed','failed') NOT NULL DEFAULT 'pending',
        reference varchar(255),
        notes text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT payments_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 10. SUPPLIERS
    // ============================================================
    await runSQL("suppliers table", `
      CREATE TABLE IF NOT EXISTS suppliers (
        id int AUTO_INCREMENT NOT NULL,
        name varchar(255) NOT NULL,
        contactName varchar(255),
        phone varchar(20),
        taxId varchar(50),
        address text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT suppliers_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 11. PURCHASES
    // ============================================================
    await runSQL("purchases table", `
      CREATE TABLE IF NOT EXISTS purchases (
        id int AUTO_INCREMENT NOT NULL,
        supplierId int NOT NULL,
        purchaseNumber varchar(50) NOT NULL,
        orderDate timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        totalAmount int NOT NULL,
        status enum('pending','received','cancelled') NOT NULL DEFAULT 'pending',
        paymentStatus enum('pending','paid') NOT NULL DEFAULT 'pending',
        paymentMethod enum('cash','qr','transfer') DEFAULT 'cash',
        isCredit int DEFAULT 0,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT purchases_id PRIMARY KEY(id),
        CONSTRAINT purchases_purchaseNumber_unique UNIQUE(purchaseNumber)
      )
    `);

    // ============================================================
    // 12. PURCHASE ITEMS
    // ============================================================
    await runSQL("purchaseItems table", `
      CREATE TABLE IF NOT EXISTS purchaseItems (
        id int AUTO_INCREMENT NOT NULL,
        purchaseId int NOT NULL,
        productId int NOT NULL,
        quantity int NOT NULL,
        price int NOT NULL,
        batchNumber varchar(50),
        expiryDate varchar(10),
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT purchaseItems_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 13. ACCOUNTS PAYABLE
    // ============================================================
    await runSQL("accountsPayable table", `
      CREATE TABLE IF NOT EXISTS accountsPayable (
        id int AUTO_INCREMENT NOT NULL,
        purchaseId int NOT NULL,
        amount int NOT NULL,
        dueDate timestamp NULL,
        status enum('unpaid','partially_paid','paid') NOT NULL DEFAULT 'unpaid',
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT accountsPayable_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 14. DELIVERY EXPENSES
    // ============================================================
    await runSQL("deliveryExpenses table", `
      CREATE TABLE IF NOT EXISTS deliveryExpenses (
        id int AUTO_INCREMENT NOT NULL,
        deliveryPersonId int NOT NULL,
        orderId int,
        amount int NOT NULL,
        type enum('fuel','subsistence','other') NOT NULL,
        notes text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT deliveryExpenses_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 15. OPERATIONAL EXPENSES
    // ============================================================
    await runSQL("operationalExpenses table", `
      CREATE TABLE IF NOT EXISTS operationalExpenses (
        id int AUTO_INCREMENT NOT NULL,
        description varchar(255) NOT NULL,
        category enum('facebook_ads','google_ads','electricity','water','internet','telephone','rent','salaries','maintenance','supplies','taxes','insurance','bank_fees','other') NOT NULL,
        amount int NOT NULL,
        paymentMethod enum('cash','qr','transfer') NOT NULL,
        expenseDate timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        dueDate timestamp NULL,
        status enum('pending','paid') NOT NULL DEFAULT 'pending',
        supplierName varchar(255),
        invoiceNumber varchar(100),
        notes text,
        userId int,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT operationalExpenses_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 16. FINANCIAL TRANSACTIONS
    // ============================================================
    await runSQL("financialTransactions table", `
      CREATE TABLE IF NOT EXISTS financialTransactions (
        id int AUTO_INCREMENT NOT NULL,
        type enum('income','expense') NOT NULL,
        category varchar(100) NOT NULL,
        paymentMethod enum('cash','qr','transfer') DEFAULT 'cash',
        amount int NOT NULL,
        userId int,
        referenceId int,
        notes text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT financialTransactions_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 17. GPS TRACKING
    // ============================================================
    await runSQL("gpsTracking table", `
      CREATE TABLE IF NOT EXISTS gpsTracking (
        id int AUTO_INCREMENT NOT NULL,
        orderId int NOT NULL,
        deliveryPersonId int NOT NULL,
        latitude varchar(50) NOT NULL,
        longitude varchar(50) NOT NULL,
        accuracy int,
        timestamp timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT gpsTracking_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 18. CASH CLOSURES
    // ============================================================
    await runSQL("cash_closures table", `
      CREATE TABLE IF NOT EXISTS cash_closures (
        id int AUTO_INCREMENT NOT NULL,
        userId int NOT NULL,
        date varchar(10) NOT NULL,
        initialCash int DEFAULT 0,
        reportedCash int DEFAULT 0,
        reportedQr int DEFAULT 0,
        reportedTransfer int DEFAULT 0,
        expectedCash int DEFAULT 0,
        expectedQr int DEFAULT 0,
        expectedTransfer int DEFAULT 0,
        expenses int DEFAULT 0,
        pendingOrders int DEFAULT 0,
        status enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
        adminNotes text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT cash_closures_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 19. CASH OPENINGS
    // ============================================================
    await runSQL("cash_openings table", `
      CREATE TABLE IF NOT EXISTS cash_openings (
        id int AUTO_INCREMENT NOT NULL,
        openingDate varchar(10) NOT NULL,
        openingAmount int NOT NULL DEFAULT 0,
        paymentMethod enum('cash','qr','transfer') DEFAULT 'cash',
        responsibleUserId int NOT NULL,
        openedByUserId int NOT NULL,
        status enum('open','closed') NOT NULL DEFAULT 'open',
        notes text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT cash_openings_id PRIMARY KEY(id)
      )
    `);

    // Add paymentMethod column if table already existed without it
    await runSQL("cash_openings.paymentMethod column", `
      ALTER TABLE cash_openings ADD COLUMN paymentMethod enum('cash','qr','transfer') DEFAULT 'cash' AFTER openingAmount
    `);

    // ============================================================
    // 20. SALES
    // ============================================================
    await runSQL("sales table", `
      CREATE TABLE IF NOT EXISTS sales (
        id int AUTO_INCREMENT NOT NULL,
        saleNumber varchar(50) NOT NULL,
        customerId int,
        customerName varchar(255),
        saleChannel enum('local','delivery') NOT NULL DEFAULT 'local',
        status enum('completed','cancelled') NOT NULL DEFAULT 'completed',
        orderId int,
        soldBy int NOT NULL,
        subtotal int NOT NULL,
        discountType enum('none','percentage','fixed') NOT NULL DEFAULT 'none',
        discountValue int NOT NULL DEFAULT 0,
        discountAmount int NOT NULL DEFAULT 0,
        total int NOT NULL,
        paymentMethod enum('cash','qr','transfer') NOT NULL,
        paymentStatus enum('pending','completed') NOT NULL DEFAULT 'completed',
        notes text,
        cancelReason text,
        cancelledAt timestamp NULL,
        cancelledBy int,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT sales_id PRIMARY KEY(id),
        CONSTRAINT sales_saleNumber_unique UNIQUE(saleNumber)
      )
    `);

    // ============================================================
    // 21. SALE ITEMS
    // ============================================================
    await runSQL("saleItems table", `
      CREATE TABLE IF NOT EXISTS saleItems (
        id int AUTO_INCREMENT NOT NULL,
        saleId int NOT NULL,
        productId int NOT NULL,
        pricingType enum('unit','wholesale','discount') NOT NULL DEFAULT 'unit',
        quantity int NOT NULL,
        basePrice int NOT NULL,
        discountType enum('none','percentage','fixed') NOT NULL DEFAULT 'none',
        discountValue int NOT NULL DEFAULT 0,
        discountAmount int NOT NULL DEFAULT 0,
        finalUnitPrice int NOT NULL DEFAULT 0,
        subtotal int NOT NULL,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT saleItems_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 22. AUDIT LOG
    // ============================================================
    await runSQL("auditLog table", `
      CREATE TABLE IF NOT EXISTS auditLog (
        id int AUTO_INCREMENT NOT NULL,
        entityType varchar(100) NOT NULL,
        entityId int NOT NULL,
        action enum('CREATE','UPDATE','DELETE') NOT NULL,
        userId int,
        oldValues text,
        newValues text,
        description text,
        ipAddress varchar(45),
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT auditLog_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 23. QUOTATIONS
    // ============================================================
    await runSQL("quotations table", `
      CREATE TABLE IF NOT EXISTS quotations (
        id int AUTO_INCREMENT NOT NULL,
        quotationNumber varchar(50) NOT NULL,
        customerId int,
        customerName varchar(255),
        status enum('pending','accepted','rejected') NOT NULL DEFAULT 'pending',
        subtotal int NOT NULL,
        discountType enum('none','percentage','fixed') NOT NULL DEFAULT 'none',
        discountValue int NOT NULL DEFAULT 0,
        discountAmount int NOT NULL DEFAULT 0,
        total int NOT NULL,
        validUntil timestamp NULL,
        notes text,
        termsAndConditions text,
        createdBy int NOT NULL,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT quotations_id PRIMARY KEY(id),
        CONSTRAINT quotations_quotationNumber_unique UNIQUE(quotationNumber)
      )
    `);

    // ============================================================
    // 24. QUOTATION ITEMS
    // ============================================================
    await runSQL("quotationItems table", `
      CREATE TABLE IF NOT EXISTS quotationItems (
        id int AUTO_INCREMENT NOT NULL,
        quotationId int NOT NULL,
        productId int NOT NULL,
        pricingType enum('unit','wholesale','discount') NOT NULL DEFAULT 'unit',
        quantity int NOT NULL,
        basePrice int NOT NULL,
        discountType enum('none','percentage','fixed') NOT NULL DEFAULT 'none',
        discountValue int NOT NULL DEFAULT 0,
        discountAmount int NOT NULL DEFAULT 0,
        finalUnitPrice int NOT NULL DEFAULT 0,
        subtotal int NOT NULL,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT quotationItems_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 25. DELIVERY EXTRA LOAD
    // ============================================================
    await runSQL("delivery_extra_load table", `
      CREATE TABLE IF NOT EXISTS delivery_extra_load (
        id int AUTO_INCREMENT NOT NULL,
        deliveryPersonId int NOT NULL,
        productId int NOT NULL,
        quantity int NOT NULL,
        type enum('sale','sample') NOT NULL DEFAULT 'sale',
        status enum('loaded','sold','used','returned') NOT NULL DEFAULT 'loaded',
        date varchar(10) NOT NULL,
        notes text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT delivery_extra_load_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 26. PRODUCTION BATCHES
    // ============================================================
    await runSQL("production_batches table", `
      CREATE TABLE IF NOT EXISTS production_batches (
        id int AUTO_INCREMENT NOT NULL,
        batchNumber varchar(50) NOT NULL,
        type enum('kefir_production','nodule_washing','maintenance') NOT NULL,
        status enum('in_progress','completed','cancelled') NOT NULL DEFAULT 'in_progress',
        startDate timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        endDate timestamp NULL,
        registeredBy int NOT NULL,
        notes text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT production_batches_id PRIMARY KEY(id),
        CONSTRAINT production_batches_batchNumber_unique UNIQUE(batchNumber)
      )
    `);

    // ============================================================
    // 27. PRODUCTION OUTPUTS
    // ============================================================
    await runSQL("production_outputs table", `
      CREATE TABLE IF NOT EXISTS production_outputs (
        id int AUTO_INCREMENT NOT NULL,
        batchId int NOT NULL,
        productId int NOT NULL,
        quantity int NOT NULL,
        expectedQuantity int,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT production_outputs_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 28. PRODUCTION INPUTS
    // ============================================================
    await runSQL("production_inputs table", `
      CREATE TABLE IF NOT EXISTS production_inputs (
        id int AUTO_INCREMENT NOT NULL,
        batchId int NOT NULL,
        productId int NOT NULL,
        quantity int NOT NULL,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT production_inputs_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 29. PRODUCTION INVENTORY
    // ============================================================
    await runSQL("production_inventory table", `
      CREATE TABLE IF NOT EXISTS production_inventory (
        id int AUTO_INCREMENT NOT NULL,
        productId int NOT NULL,
        quantity int NOT NULL DEFAULT 0,
        lastUpdated timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT production_inventory_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // 30. INVENTORY TRANSFERS
    // ============================================================
    await runSQL("inventory_transfers table", `
      CREATE TABLE IF NOT EXISTS inventory_transfers (
        id int AUTO_INCREMENT NOT NULL,
        transferNumber varchar(50) NOT NULL,
        direction enum('to_production','to_general') NOT NULL,
        status enum('completed','cancelled') NOT NULL DEFAULT 'completed',
        userId int NOT NULL,
        notes text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT inventory_transfers_id PRIMARY KEY(id),
        CONSTRAINT inventory_transfers_transferNumber_unique UNIQUE(transferNumber)
      )
    `);

    // ============================================================
    // 31. INVENTORY TRANSFER ITEMS
    // ============================================================
    await runSQL("inventory_transfer_items table", `
      CREATE TABLE IF NOT EXISTS inventory_transfer_items (
        id int AUTO_INCREMENT NOT NULL,
        transferId int NOT NULL,
        productId int NOT NULL,
        quantity int NOT NULL,
        productName varchar(255),
        productUnit varchar(20),
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT inventory_transfer_items_id PRIMARY KEY(id)
      )
    `);

    // ============================================================
    // ENSURE MISSING COLUMNS ON EXISTING TABLES
    // (for tables that were created by old migrations without these columns)
    // ============================================================
    console.log("\n[EnsureTables] Checking for missing columns on existing tables...");

    // inventory columns
    await runSQL("inventory.batchNumber", `ALTER TABLE inventory ADD COLUMN batchNumber VARCHAR(50) AFTER productId`);
    await runSQL("inventory.expiryDate", `ALTER TABLE inventory ADD COLUMN expiryDate VARCHAR(10) AFTER minStock`);

    // inventoryMovements columns
    await runSQL("inventoryMovements.userId", `ALTER TABLE inventoryMovements ADD COLUMN userId INT AFTER notes`);
    await runSQL("inventoryMovements.orderId", `ALTER TABLE inventoryMovements ADD COLUMN orderId INT AFTER userId`);
    await runSQL("inventoryMovements.saleId", `ALTER TABLE inventoryMovements ADD COLUMN saleId INT AFTER orderId`);
    await runSQL("inventoryMovements.batchNumber", `ALTER TABLE inventoryMovements ADD COLUMN batchNumber VARCHAR(50) AFTER saleId`);

    // purchaseItems columns
    await runSQL("purchaseItems.batchNumber", `ALTER TABLE purchaseItems ADD COLUMN batchNumber VARCHAR(50) AFTER price`);
    await runSQL("purchaseItems.expiryDate", `ALTER TABLE purchaseItems ADD COLUMN expiryDate VARCHAR(10) AFTER batchNumber`);

    // orders columns
    await runSQL("orders.sourceChannel", `ALTER TABLE orders ADD COLUMN sourceChannel enum('facebook','tiktok','marketplace','referral','other') DEFAULT 'other' AFTER notes`);
    await runSQL("orders.cancelledBy", `ALTER TABLE orders ADD COLUMN cancelledBy enum('client','company','system') AFTER sourceChannel`);
    await runSQL("orders.cancelReason", `ALTER TABLE orders ADD COLUMN cancelReason text AFTER cancelledBy`);
    await runSQL("orders.rescheduleReason", `ALTER TABLE orders ADD COLUMN rescheduleReason text AFTER cancelReason`);
    await runSQL("orders.deliveryDate", `ALTER TABLE orders ADD COLUMN deliveryDate varchar(10) AFTER rescheduleReason`);
    await runSQL("orders.deliveryTime", `ALTER TABLE orders ADD COLUMN deliveryTime varchar(5) AFTER deliveryDate`);
    await runSQL("orders.rescheduleRequested", `ALTER TABLE orders ADD COLUMN rescheduleRequested int DEFAULT 0 AFTER deliveryTime`);
    await runSQL("orders.requestedDate", `ALTER TABLE orders ADD COLUMN requestedDate varchar(10) AFTER rescheduleRequested`);
    await runSQL("orders.requestedTime", `ALTER TABLE orders ADD COLUMN requestedTime varchar(5) AFTER requestedDate`);
    await runSQL("orders.cancellationRequested", `ALTER TABLE orders ADD COLUMN cancellationRequested int DEFAULT 0 AFTER requestedTime`);
    await runSQL("orders.cancellationReason", `ALTER TABLE orders ADD COLUMN cancellationReason text AFTER cancellationRequested`);
    await runSQL("orders.deliveredAt", `ALTER TABLE orders ADD COLUMN deliveredAt timestamp NULL AFTER updatedAt`);

    // orderItems columns - ensure pricingType exists
    await runSQL("orderItems.pricingType", `ALTER TABLE orderItems ADD COLUMN pricingType enum('unit','wholesale','discount') NOT NULL DEFAULT 'unit' AFTER productId`);

    // customers profile columns
    await runSQL("customers.age", `ALTER TABLE customers ADD COLUMN age INT AFTER longitude`);
    await runSQL("customers.gender", `ALTER TABLE customers ADD COLUMN gender VARCHAR(30) AFTER age`);
    await runSQL("customers.socioeconomicLevel", `ALTER TABLE customers ADD COLUMN socioeconomicLevel VARCHAR(50) AFTER gender`);
    await runSQL("customers.sourceChannel", `ALTER TABLE customers ADD COLUMN sourceChannel enum('facebook','tiktok','marketplace','referral','other') DEFAULT 'other' AFTER socioeconomicLevel`);
    await runSQL("customers.customerType", `ALTER TABLE customers ADD COLUMN customerType enum('retail','wholesale') NOT NULL DEFAULT 'retail' AFTER sourceChannel`);
    await runSQL("customers.interestHealthFitness", `ALTER TABLE customers ADD COLUMN interestHealthFitness INT NOT NULL DEFAULT 0 AFTER customerType`);
    await runSQL("customers.interestNaturalFood", `ALTER TABLE customers ADD COLUMN interestNaturalFood INT NOT NULL DEFAULT 0 AFTER interestHealthFitness`);
    await runSQL("customers.interestDigestiveIssues", `ALTER TABLE customers ADD COLUMN interestDigestiveIssues INT NOT NULL DEFAULT 0 AFTER interestNaturalFood`);
    await runSQL("customers.lifestyleGym", `ALTER TABLE customers ADD COLUMN lifestyleGym INT NOT NULL DEFAULT 0 AFTER interestDigestiveIssues`);
    await runSQL("customers.lifestyleVegan", `ALTER TABLE customers ADD COLUMN lifestyleVegan INT NOT NULL DEFAULT 0 AFTER lifestyleGym`);
    await runSQL("customers.lifestyleBiohacking", `ALTER TABLE customers ADD COLUMN lifestyleBiohacking INT NOT NULL DEFAULT 0 AFTER lifestyleVegan`);

    // products production columns
    await runSQL("products.category enum upgrade", `ALTER TABLE products MODIFY COLUMN category enum('finished_product','raw_material','supplies','insumo') NOT NULL DEFAULT 'finished_product'`);
    await runSQL("products.salePrice", `ALTER TABLE products ADD COLUMN salePrice INT NOT NULL DEFAULT 0 AFTER price`);
    await runSQL("products.wholesalePrice", `ALTER TABLE products ADD COLUMN wholesalePrice INT NOT NULL DEFAULT 0 AFTER salePrice`);
    await runSQL("products.discountPrice", `ALTER TABLE products ADD COLUMN discountPrice INT NOT NULL DEFAULT 0 AFTER wholesalePrice`);
    await runSQL("products.wholesaleDiscountType", `ALTER TABLE products ADD COLUMN wholesaleDiscountType enum('percentage','fixed') DEFAULT 'percentage' AFTER discountPrice`);
    await runSQL("products.wholesaleDiscountValue", `ALTER TABLE products ADD COLUMN wholesaleDiscountValue INT NOT NULL DEFAULT 0 AFTER wholesaleDiscountType`);
    await runSQL("products.unit", `ALTER TABLE products ADD COLUMN unit varchar(20) NOT NULL DEFAULT 'unidad' AFTER wholesaleDiscountValue`);
    await runSQL("products.presentationQuantity", `ALTER TABLE products ADD COLUMN presentationQuantity int NOT NULL DEFAULT 1 AFTER unit`);
    await runSQL("products.presentationUnit", `ALTER TABLE products ADD COLUMN presentationUnit varchar(20) NOT NULL DEFAULT 'unidad' AFTER presentationQuantity`);
    await runSQL("products.presentationVolumeMl", `ALTER TABLE products ADD COLUMN presentationVolumeMl INT NOT NULL DEFAULT 0 AFTER presentationUnit`);
    await runSQL("products.presentationWeightGr", `ALTER TABLE products ADD COLUMN presentationWeightGr INT NOT NULL DEFAULT 0 AFTER presentationVolumeMl`);
    await runSQL("products.productionRole", `ALTER TABLE products ADD COLUMN productionRole enum('none','milk','sugar','culture','bottle','cap','label','packaging','finished_good','other') NOT NULL DEFAULT 'none' AFTER presentationWeightGr`);
    await runSQL("products.storageLocation", `ALTER TABLE products ADD COLUMN storageLocation VARCHAR(100) AFTER productionRole`);
    await runSQL("products.supplierName", `ALTER TABLE products ADD COLUMN supplierName VARCHAR(255) AFTER storageLocation`);
    await runSQL("products.productionNotes", `ALTER TABLE products ADD COLUMN productionNotes TEXT AFTER supplierName`);
    await runSQL("products.status enum upgrade", `ALTER TABLE products MODIFY COLUMN status enum('active','production','inactive') NOT NULL DEFAULT 'active'`);
    await runSQL("products.imageUrl", `ALTER TABLE products ADD COLUMN imageUrl VARCHAR(500) AFTER status`);
    await runSQL("products.storefrontCategory", `ALTER TABLE products ADD COLUMN storefrontCategory VARCHAR(100) AFTER imageUrl`);
    await runSQL("products.storefrontSubcategory", `ALTER TABLE products ADD COLUMN storefrontSubcategory VARCHAR(100) AFTER storefrontCategory`);
    await runSQL("products.description", `ALTER TABLE products ADD COLUMN description TEXT AFTER storefrontSubcategory`);
    await runSQL("products.nutritionalInfo", `ALTER TABLE products ADD COLUMN nutritionalInfo TEXT AFTER description`);
    await runSQL("products.benefits", `ALTER TABLE products ADD COLUMN benefits TEXT AFTER nutritionalInfo`);
    await runSQL("products.isFeatured", `ALTER TABLE products ADD COLUMN isFeatured INT DEFAULT 0 AFTER benefits`);
    await runSQL("products.tags", `ALTER TABLE products ADD COLUMN tags VARCHAR(255) AFTER isFeatured`);
    await runSQL("products.inCatalog", `ALTER TABLE products ADD COLUMN inCatalog INT DEFAULT 1 AFTER tags`);
    await runSQL("products.isVisibleInInventory", `ALTER TABLE products ADD COLUMN isVisibleInInventory INT DEFAULT 1 AFTER inCatalog`);

    // branches & multi-branch tables
    await runSQL("branches table", `
      CREATE TABLE IF NOT EXISTS branches (
        id int AUTO_INCREMENT NOT NULL,
        name varchar(255) NOT NULL,
        address text,
        phone varchar(50),
        isMainWarehouse int NOT NULL DEFAULT 0,
        status enum('active','inactive') NOT NULL DEFAULT 'active',
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT branches_id PRIMARY KEY(id)
      )
    `);
    await runSQL("branches.address", `ALTER TABLE branches ADD COLUMN address text`);
    await runSQL("branches.phone", `ALTER TABLE branches ADD COLUMN phone varchar(50)`);
    await runSQL("branches.isMainWarehouse", `ALTER TABLE branches ADD COLUMN isMainWarehouse int NOT NULL DEFAULT 0`);
    await runSQL("branches.status", `ALTER TABLE branches ADD COLUMN status enum('active','inactive') NOT NULL DEFAULT 'active'`);
    await runSQL("branches.createdAt", `ALTER TABLE branches ADD COLUMN createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP`);
    await runSQL("branches.updatedAt", `ALTER TABLE branches ADD COLUMN updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`);
    await runSQL("seed default branch", `
      INSERT INTO branches (id, name, isMainWarehouse, status)
      SELECT 1, 'Sucursal Central', 1, 'active'
      FROM DUAL
      WHERE NOT EXISTS (SELECT 1 FROM branches LIMIT 1)
    `);
    await runSQL("userBranches table", `
      CREATE TABLE IF NOT EXISTS userBranches (
        id int AUTO_INCREMENT NOT NULL,
        userId int NOT NULL,
        branchId int NOT NULL,
        isDefault int NOT NULL DEFAULT 0,
        CONSTRAINT userBranches_id PRIMARY KEY(id)
      )
    `);

    // credit tables (CXC & payments)
    await runSQL("accountsReceivable table", `
      CREATE TABLE IF NOT EXISTS accountsReceivable (
        id int AUTO_INCREMENT NOT NULL,
        saleId int NOT NULL,
        customerId int NOT NULL,
        totalAmount int NOT NULL,
        paidAmount int NOT NULL DEFAULT 0,
        balance int NOT NULL,
        dueDate varchar(10),
        status enum('unpaid','partially_paid','paid','overdue') NOT NULL DEFAULT 'unpaid',
        adminOverrideUserId int,
        adminOverrideReason text,
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT accountsReceivable_id PRIMARY KEY(id)
      )
    `);
    await runSQL("creditPayments table", `
      CREATE TABLE IF NOT EXISTS creditPayments (
        id int AUTO_INCREMENT NOT NULL,
        type enum('receivable','payable') NOT NULL,
        accountsReceivableId int,
        accountsPayableId int,
        customerId int,
        supplierId int,
        amount int NOT NULL,
        paymentMethod enum('cash','qr','transfer') NOT NULL DEFAULT 'cash',
        reference varchar(255),
        notes text,
        userId int NOT NULL,
        receiptNumber varchar(50),
        createdAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT creditPayments_id PRIMARY KEY(id)
      )
    `);

    // store settings, production control storage, and BOM recipes
    await runSQL("store_settings table", `
      CREATE TABLE IF NOT EXISTS store_settings (
        id int AUTO_INCREMENT NOT NULL,
        whatsappPhone varchar(50) NOT NULL DEFAULT '59170000000',
        whatsappDefaultMessage text,
        announcementText varchar(255) DEFAULT '🚚 Envíos a todo el país • Coordinación directa por WhatsApp • Productos 100% naturales',
        announcementActive int DEFAULT 1,
        currencySymbol varchar(10) NOT NULL DEFAULT 'Bs.',
        minOrderAmount int DEFAULT 0,
        storeStatus enum('open','closed') DEFAULT 'open',
        contactEmail varchar(255) DEFAULT 'contacto@vitalia.bo',
        contactPhone varchar(50) DEFAULT '+591 70000000',
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT store_settings_id PRIMARY KEY(id)
      )
    `);
    await runSQL("kefir_storage table", `
      CREATE TABLE IF NOT EXISTS kefir_storage (
        storage_key varchar(100) NOT NULL,
        storage_value longtext NOT NULL,
        updated_at timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (storage_key)
      )
    `);
    await runSQL("product_recipes table", `
      CREATE TABLE IF NOT EXISTS product_recipes (
        id int AUTO_INCREMENT NOT NULL,
        finishedProductId int NOT NULL,
        yieldUnits int NOT NULL DEFAULT 1,
        indirectCostCents int NOT NULL DEFAULT 0,
        itemsJson text NOT NULL,
        updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_recipe_product (finishedProductId)
      )
    `);

    // missing credit, branchId, and transfer columns on existing tables
    await runSQL("customers.taxId", `ALTER TABLE customers ADD COLUMN taxId varchar(50)`);
    await runSQL("customers.creditLimit", `ALTER TABLE customers ADD COLUMN creditLimit int NOT NULL DEFAULT 0`);
    await runSQL("customers.creditDays", `ALTER TABLE customers ADD COLUMN creditDays int NOT NULL DEFAULT 30`);
    await runSQL("customers.allowCredit", `ALTER TABLE customers ADD COLUMN allowCredit int NOT NULL DEFAULT 1`);
    await runSQL("suppliers.creditDays", `ALTER TABLE suppliers ADD COLUMN creditDays int NOT NULL DEFAULT 30`);
    await runSQL("suppliers.creditLimit", `ALTER TABLE suppliers ADD COLUMN creditLimit int NOT NULL DEFAULT 0`);
    await runSQL("accountsPayable.supplierId", `ALTER TABLE accountsPayable ADD COLUMN supplierId int NOT NULL DEFAULT 1`);
    await runSQL("accountsPayable.totalAmount", `ALTER TABLE accountsPayable ADD COLUMN totalAmount int NOT NULL DEFAULT 0`);
    await runSQL("accountsPayable.paidAmount", `ALTER TABLE accountsPayable ADD COLUMN paidAmount int NOT NULL DEFAULT 0`);
    await runSQL("accountsPayable.balance", `ALTER TABLE accountsPayable ADD COLUMN balance int NOT NULL DEFAULT 0`);
    await runSQL("accountsPayable.status enum upgrade", `ALTER TABLE accountsPayable MODIFY COLUMN status enum('unpaid','partially_paid','paid','overdue') NOT NULL DEFAULT 'unpaid'`);
    await runSQL("accountsPayable.updatedAt", `ALTER TABLE accountsPayable ADD COLUMN updatedAt timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`);
    await runSQL("inventory.branchId", `ALTER TABLE inventory ADD COLUMN branchId int NOT NULL DEFAULT 1`);
    await runSQL("inventory.isVisible", `ALTER TABLE inventory ADD COLUMN isVisible int NOT NULL DEFAULT 1`);
    await runSQL("inventoryMovements.branchId", `ALTER TABLE inventoryMovements ADD COLUMN branchId int NOT NULL DEFAULT 1`);
    await runSQL("orders.branchId", `ALTER TABLE orders ADD COLUMN branchId int NOT NULL DEFAULT 1`);
    await runSQL("operationalExpenses.branchId", `ALTER TABLE operationalExpenses ADD COLUMN branchId int NOT NULL DEFAULT 1`);
    await runSQL("financialTransactions.branchId", `ALTER TABLE financialTransactions ADD COLUMN branchId int NOT NULL DEFAULT 1`);
    await runSQL("cash_closures.branchId", `ALTER TABLE cash_closures ADD COLUMN branchId int NOT NULL DEFAULT 1`);
    await runSQL("cash_openings.branchId", `ALTER TABLE cash_openings ADD COLUMN branchId int NOT NULL DEFAULT 1`);
    await runSQL("sales.branchId", `ALTER TABLE sales ADD COLUMN branchId int NOT NULL DEFAULT 1`);
    await runSQL("sales.paymentMethod enum upgrade", `ALTER TABLE sales MODIFY COLUMN paymentMethod enum('cash','qr','transfer','credit') NOT NULL`);
    await runSQL("sales.dueDate", `ALTER TABLE sales ADD COLUMN dueDate varchar(10)`);
    await runSQL("sales.adminOverrideUserId", `ALTER TABLE sales ADD COLUMN adminOverrideUserId int`);
    await runSQL("inventory_transfers.direction", `ALTER TABLE inventory_transfers ADD COLUMN direction enum('to_production','to_general','branch_transfer') NOT NULL DEFAULT 'branch_transfer'`);
    await runSQL("inventory_transfers.direction enum upgrade", `ALTER TABLE inventory_transfers MODIFY COLUMN direction enum('to_production','to_general','branch_transfer') NOT NULL`);
    await runSQL("inventory_transfers.sourceBranchId", `ALTER TABLE inventory_transfers ADD COLUMN sourceBranchId int`);
    await runSQL("inventory_transfers.destinationBranchId", `ALTER TABLE inventory_transfers ADD COLUMN destinationBranchId int`);
    await runSQL("inventory_transfers.status enum upgrade", `ALTER TABLE inventory_transfers MODIFY COLUMN status enum('pending','in_transit','completed') NOT NULL DEFAULT 'completed'`);
    await runSQL("products.symptoms", `ALTER TABLE products ADD COLUMN symptoms text`);
    await runSQL("products.packItemsJson", `ALTER TABLE products ADD COLUMN packItemsJson text`);

    console.log("\n[EnsureTables] ✅ All tables verified and all columns ensured!");
  } finally {
    await connection.end();
  }
}

if (process.argv[1] && process.argv[1].includes("ensure_tables.ts")) {
  ensureTables().catch((error) => {
    console.error("[EnsureTables] Failed:", error);
    process.exit(1);
  });
}
