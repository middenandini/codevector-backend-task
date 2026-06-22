const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

// 1. Connect to PostgreSQL
const pool = new Pool({
    connectionString: 'postgresql://neondb_owner:npg_WmTaV3BH1DLY@ep-lucky-moon-atpfcods-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require', // <-- Paste your real link here!
    ssl: { rejectUnauthorized: false }
});// 2. High-Speed Database Seeder (Inserts 200,000 items in large batches)
// Change this line from app.post to app.get:
app.get('/seed', async (req, res) => {
    const categories = ['Electronics', 'Clothing', 'Home', 'Books', 'Beauty'];
    const names = ['Wireless Mouse', 'Hoodie', 'Coffee Maker', 'Novel', 'Lip Balm', 'Running Shoes'];
    const totalRecords = 200000;
    const batchSize = 10000;

    try {
        console.log("Starting high-speed seed...");
        let baseTime = new Date();

        for (let i = 0; i < totalRecords; i += batchSize) {
            let values = [];
            let queryValuesStr = [];
            let counter = 1;

            for (let j = 0; j < batchSize; j++) {
                // Stagger timestamps backwards so we have historical variation
                const createdAt = new Date(baseTime.getTime() - (i + j) * 60000); 
                const name = `${names[Math.floor(Math.random() * names.length)]} #${Math.floor(Math.random() * 9000 + 1000)}`;
                const category = categories[Math.floor(Math.random() * categories.length)];
                const price = parseFloat((Math.random() * 500 + 5).toFixed(2));

                values.push(name, category, price, createdAt);
                queryValuesStr.push(`($${counter}, $${counter+1}, $${counter+2}, $${counter+3})`);
                counter += 4;
            }

            const query = `INSERT INTO products (name, category, price, created_at) VALUES ${queryValuesStr.join(',')}`;
            await pool.query(query, values);
            console.log(`Seeded ${i + batchSize}/${totalRecords} rows...`);
        }

        res.send({ message: "200,000 items successfully generated in seconds!" });
    } catch (err) {
        console.error(err);
        res.status(500).send({ error: err.message });
    }
});

// 3. Fast Keyset (Cursor-Based) Pagination Endpoint
app.get('/products', async (req, res) => {
    const { category, limit = 20, cursor_timestamp, cursor_id } = req.query;

    if (!category) {
        return res.status(400).send({ error: "Category query parameter is required" });
    }

    try {
        let query = `SELECT id, name, category, price, created_at FROM products WHERE category = $1`;
        let params = [category];

        // If the user has scrolled before, fetch records strictly older than the last seen item
        if (cursor_timestamp && cursor_id) {
            query += ` AND (created_at < $2 OR (created_at = $2 AND id < $3))`;
            params.push(cursor_timestamp, cursor_id);
        }

        // Standard dynamic safety limit
        query += ` ORDER BY created_at DESC, id DESC LIMIT $${params.length + 1}`;
        params.push(parseInt(limit));

        const result = await pool.query(query, params);
        const products = result.rows;

        // Construct the next cursor token if there's more data
        let nextCursor = null;
        if (products.length === parseInt(limit)) {
            const lastItem = products[products.length - 1];
            nextCursor = {
                cursor_timestamp: lastItem.created_at.toISOString(),
                cursor_id: lastItem.id
            };
        }

        res.json({
            data: products,
            next_cursor: nextCursor
        });
    } catch (err) {
        res.status(500).send({ error: err.message });
    }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));