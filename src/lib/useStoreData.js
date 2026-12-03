import { useEffect, useState } from "react";
import { getSupabase, supabaseConfigured } from "./supabase";
import { resolveProductImages } from "./productImages";

function mapProduct(row) {
  const images = resolveProductImages(
    row.images || [],
    row.categories?.slug,
    row.name,
  );
  return {
    ...row,
    category: row.categories?.slug || "",
    categoryName: row.categories?.name || "",
    desc: row.description || "",
    image: images[0] || "",
    images,
    specs: row.specs || {},
    features: row.features || [],
  };
}

export function useStoreData() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabaseConfigured) {
        setError(
          "Товарларды көрсөтүү үчүн Supabase жөндөөлөрү керек. Администратор VITE_SUPABASE_URL жана VITE_SUPABASE_ANON_KEY маанилерин орнотушу зарыл.",
        );
        setLoading(false);
        return;
      }

      const client = getSupabase();
      const [productResult, categoryResult] = await Promise.all([
        client
          .from("products")
          .select("*, categories(name, slug)")
          .order("created_at", { ascending: false }),
        client.from("categories").select("*").order("sort_order"),
      ]);

      if (!active) return;
      if (productResult.error || categoryResult.error) {
        setError(
          productResult.error?.message ||
            categoryResult.error?.message ||
            "Товарларды жүктөө мүмкүн болгон жок.",
        );
      } else {
        setProducts(productResult.data.map(mapProduct));
        setCategories(categoryResult.data);
      }
      setLoading(false);
    }

    load();
    if (!supabaseConfigured)
      return () => {
        active = false;
      };
    const client = getSupabase();
    const channel = client
      .channel("store-catalog")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        load,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "categories" },
        load,
      )
      .subscribe();
    return () => {
      active = false;
      client.removeChannel(channel);
    };
  }, []);

  return { products, categories, loading, error };
}
