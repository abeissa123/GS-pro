import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import { type Request, type Response } from "express";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Database initialization
  const db = new Database("inventory.db", { verbose: console.log });

  // Create tables if they don't exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 0,
      price REAL NOT NULL DEFAULT 0.0,
      category TEXT NOT NULL,
      date_added TEXT NOT NULL,
      posX REAL DEFAULT 0,
      posY REAL DEFAULT 0,
      posZ REAL DEFAULT 0,
      barcode TEXT
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      type TEXT NOT NULL, -- 'in' or 'out'
      quantity INTEGER NOT NULL,
      date TEXT NOT NULL,
      FOREIGN KEY(product_id) REFERENCES products(id)
    );
  `);

  try {
    db.prepare("ALTER TABLE products ADD COLUMN barcode TEXT;").run();
  } catch (e) {
    // Ignore if column already exists
  }
  
  try {
    db.prepare("ALTER TABLE products ADD COLUMN batches TEXT DEFAULT '[]';").run();
  } catch (e) {
    // Ignore if column already exists
  }

  // --- API Routes ---

  // Get all products
  app.get("/api/products", (req, res) => {
    try {
      const stmt = db.prepare("SELECT * FROM products");
      const products = stmt.all();
      res.json(products);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Create product
  app.post("/api/products", (req, res) => {
    const { name, quantity, price, category, posX, posY, posZ, barcode, batches } = req.body;
    const id = Math.random().toString(36).substring(2, 10);
    const dateAdded = new Date().toISOString();
    const batchesStr = batches ? JSON.stringify(batches) : '[]';
    
    try {
      const stmt = db.prepare(`
        INSERT INTO products (id, name, quantity, price, category, date_added, posX, posY, posZ, barcode, batches)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(id, name, quantity || 0, price || 0, category || 'Général', dateAdded, posX || 0, posY || 0, posZ || 0, barcode || '', batchesStr);

      // Log transaction
      if (quantity > 0) {
         const tId = Math.random().toString(36).substring(2, 10);
         db.prepare(`INSERT INTO transactions (id, product_id, type, quantity, date) VALUES (?, ?, 'in', ?, ?)`).run(tId, id, quantity, dateAdded);
      }

      res.status(201).json({ id, name, quantity, price, category, date_added: dateAdded, posX, posY, posZ, barcode, batches: batchesStr });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Update product (including position)
  app.put("/api/products/:id", (req, res) => {
    const { id } = req.params;
    const { name, quantity, price, category, posX, posY, posZ, barcode, batches } = req.body;
    const batchesStr = batches ? JSON.stringify(batches) : '[]';
    try {
      // Create diff for transaction log if quantity changed
      const currentStmt = db.prepare("SELECT quantity FROM products WHERE id = ?");
      const current = currentStmt.get(id) as { quantity: number } | undefined;
      
      const stmt = db.prepare(`
        UPDATE products 
        SET name = ?, quantity = ?, price = ?, category = ?, posX = ?, posY = ?, posZ = ?, barcode = ?, batches = ?
        WHERE id = ?
      `);
      const info = stmt.run(name, quantity, price, category, posX, posY, posZ, barcode || '', batchesStr, id);
      
      if (info.changes > 0) {
        if (current && current.quantity !== quantity) {
          const diff = quantity - current.quantity;
          const type = diff > 0 ? 'in' : 'out';
          const tId = Math.random().toString(36).substring(2, 10);
          db.prepare(`INSERT INTO transactions (id, product_id, type, quantity, date) VALUES (?, ?, ?, ?, ?)`).run(tId, id, type, Math.abs(diff), new Date().toISOString());
        }
        res.json({ message: "Product updated successfully" });
      } else {
        res.status(404).json({ error: "Product not found" });
      }
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Delete product
  app.delete("/api/products/:id", (req, res) => {
    const { id } = req.params;
    try {
      db.prepare("DELETE FROM transactions WHERE product_id = ?").run(id);
      const stmt = db.prepare("DELETE FROM products WHERE id = ?");
      stmt.run(id);
      res.json({ message: "Product deleted" });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Delete transaction
  app.delete("/api/transactions/:id", (req, res) => {
    const { id } = req.params;
    try {
      db.prepare("DELETE FROM transactions WHERE id = ?").run(id);
      res.json({ message: "Transaction deleted" });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Dashboard Stats
  app.get("/api/stats", (req, res) => {
    try {
      const totalProductsRow = db.prepare("SELECT COUNT(*) as count FROM products").get() as any;
      const totalValueRow = db.prepare("SELECT SUM(quantity * price) as value FROM products").get() as any;
      const lowStockRow = db.prepare("SELECT COUNT(*) as count FROM products WHERE quantity < 10").get() as any;
      
      const recentTransactions = db.prepare(`
        SELECT t.id, t.type, t.quantity, t.date, p.name 
        FROM transactions t 
        JOIN products p ON t.product_id = p.id 
        ORDER BY t.date DESC LIMIT 5
      `).all();

      res.json({
        totalProducts: totalProductsRow.count || 0,
        totalValue: totalValueRow.value || 0,
        lowStock: lowStockRow.count || 0,
        recentTransactions
      });
    } catch(e:any) {
      res.status(500).json({error: e.message});
    }
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log("Server running on http://localhost:" + PORT);
  });
}

startServer();
