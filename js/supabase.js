import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
    import.meta.env.VITE_SUPABASE_URL;

const supabaseKey =
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase credentials are missing.");
}

export const supabase = createClient(
    supabaseUrl,
    supabaseKey
);

async function testConnection() {

    const { data, error } = await supabase
        .from("certifications")
        .select("id")
        .limit(1);

    if (error) {
        console.error("Supabase connection failed:", error.message);
        return;
    }

    console.log("Supabase connected successfully!");
    console.log("Database response:", data);
}

testConnection();