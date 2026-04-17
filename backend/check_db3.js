require('dotenv').config();
const { Client } = require('pg');

async function main() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL,
    });
    await client.connect();

    try {
        console.log("Adding additional_info to products...");
        await client.query("ALTER TABLE products ADD COLUMN IF NOT EXISTS additional_info TEXT;");
        console.log("Success! Columns in products:");
        
        const res = await client.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'products'");
        console.table(res.rows);
    } catch (err) {
        console.error(err);
    } finally {
        await client.end();
    }
}

main();
