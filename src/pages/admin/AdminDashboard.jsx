import { useCallback, useEffect, useMemo, useState } from "react";
import { getSupabase } from "../../lib/supabase";
import { resolveProductImages } from "../../lib/productImages";
import AdminAccountSettings from "./AdminAccountSettings";

const EMPTY_PRODUCT = {
  name: "",
  category_id: "",
  price: "",
  old_price: "",
  description: "",
  features: [""],
  specsText: "{}",
  images: [],
  in_stock: true,
  featured: false,
};

function slugify(value) {
  const transliteration = {
    а: "a",
    б: "b",
    в: "v",
    г: "g",
    д: "d",
    е: "e",
    ё: "yo",
    ж: "j",
    з: "z",
    и: "i",
    й: "y",
    к: "k",
    л: "l",
    м: "m",
    н: "n",
    ң: "ng",
    о: "o",
    ө: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    у: "u",
    ү: "u",
    ф: "f",
    х: "h",
    ц: "ts",
    ч: "ch",
    ш: "sh",
    щ: "sh",
    ы: "y",
    э: "e",
    ю: "yu",
    я: "ya",
  };
  return value
    .toLocaleLowerCase("ky")
    .split("")
    .map((char) => transliteration[char] || char)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function AdminDashboard({ session }) {
  const client = getSupabase();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");
  const [editing, setEditing] = useState(null);
  const [categoryName, setCategoryName] = useState("");
  const [priceEditing, setPriceEditing] = useState("");
  const [priceId, setPriceId] = useState(null);
  const [orders, setOrders] = useState([]);
  const [ordersUnavailable, setOrdersUnavailable] = useState(false);
  const [view, setView] = useState("products");
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [productResult, categoryResult, orderResult] = await Promise.all([
      client
        .from("products")
        .select("*, categories(name, slug)")
        .order("created_at", { ascending: false }),
      client.from("categories").select("*").order("sort_order"),
      client
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);
    if (productResult.error || categoryResult.error) {
      setMessage(
        `Маалыматты жүктөө катасы: ${productResult.error?.message || categoryResult.error?.message}`,
      );
      setMessageType("error");
    } else {
      setProducts(productResult.data);
      setCategories(categoryResult.data);
      setOrders(orderResult.data || []);
      setOrdersUnavailable(Boolean(orderResult.error));
    }
    setLoading(false);
  }, [client]);

  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    const channel = client
      .channel("admin-orders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        refresh,
      )
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [client, refresh]);

  const filteredProducts = useMemo(
    () =>
      products.filter((product) =>
        `${product.name} ${product.categories?.name || ""}`
          .toLocaleLowerCase("ky")
          .includes(search.toLocaleLowerCase("ky")),
      ),
    [products, search],
  );

  function notify(text, type = "success") {
    setMessage(text);
    setMessageType(type);
  }

  async function savePrice(product) {
    const nextPrice = Number(priceEditing);
    if (!Number.isFinite(nextPrice) || nextPrice < 0) {
      notify("Бааны туура жазыңыз.", "error");
      setPriceId(null);
      return;
    }
    if (product.old_price && nextPrice >= product.old_price) {
      notify(
        "Жаңы баа эски баадан төмөн болушу керек. Эки бааны товарды өзгөртүү бөлүмүнөн оңдоңуз.",
        "error",
      );
      setPriceId(null);
      return;
    }
    const { error } = await client
      .from("products")
      .update({ price: nextPrice })
      .eq("id", product.id);
    if (error)
      notify(`Бааны өзгөртүү мүмкүн болгон жок: ${error.message}`, "error");
    else {
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? { ...item, price: nextPrice } : item,
        ),
      );
      notify("Баасы ийгиликтүү өзгөртүлдү.");
    }
    setPriceId(null);
  }

  async function deleteProduct(product) {
    if (!window.confirm(`«${product.name}» товарын өчүрөсүзбү?`)) return;
    const { error } = await client
      .from("products")
      .delete()
      .eq("id", product.id);
    if (error)
      notify(`Товарды өчүрүү мүмкүн болгон жок: ${error.message}`, "error");
    else {
      setProducts((current) =>
        current.filter((item) => item.id !== product.id),
      );
      notify("Товар өчүрүлдү.");
    }
  }

  async function addCategory(event) {
    event.preventDefault();
    const name = categoryName.trim();
    if (!name) return;
    const { error } = await client.from("categories").insert({
      name,
      slug: `${slugify(name)}-${Date.now().toString(36)}`,
      sort_order: categories.length
        ? Math.max(...categories.map((item) => item.sort_order)) + 1
        : 0,
    });
    if (error) notify(`Категория кошулган жок: ${error.message}`, "error");
    else {
      setCategoryName("");
      notify("Категория кошулду.");
      refresh();
    }
  }

  async function renameCategory(category) {
    const name = window
      .prompt("Категориянын жаңы аталышы:", category.name)
      ?.trim();
    if (!name || name === category.name) return;
    const { error } = await client
      .from("categories")
      .update({ name })
      .eq("id", category.id);
    if (error)
      notify(`Атын өзгөртүү мүмкүн болгон жок: ${error.message}`, "error");
    else {
      notify("Категориянын аты өзгөртүлдү.");
      refresh();
    }
  }

  async function reorderCategory(category, direction) {
    const index = categories.findIndex((item) => item.id === category.id);
    const target = categories[index + direction];
    if (!target) return;
    const { error } = await client
      .from("categories")
      .update({ sort_order: target.sort_order })
      .eq("id", category.id);
    if (!error) {
      const { error: otherError } = await client
        .from("categories")
        .update({ sort_order: category.sort_order })
        .eq("id", target.id);
      if (otherError) {
        notify(`Иреттөө толук сакталган жок: ${otherError.message}`, "error");
        refresh();
        return;
      }
      refresh();
    } else notify(`Иреттөө мүмкүн болгон жок: ${error.message}`, "error");
  }

  async function deleteCategory(category) {
    const hasProducts = products.some(
      (product) => product.category_id === category.id,
    );
    if (hasProducts) {
      notify(
        "Бул категорияда товарлар бар. Адегенде аларды башка категорияга жылдырыңыз.",
        "error",
      );
      return;
    }
    if (!window.confirm(`«${category.name}» категориясын өчүрөсүзбү?`)) return;
    const { error } = await client
      .from("categories")
      .delete()
      .eq("id", category.id);
    if (error) notify(`Категория өчүрүлгөн жок: ${error.message}`, "error");
    else {
      notify("Категория өчүрүлдү.");
      refresh();
    }
  }

  async function logout() {
    const { error } = await client.auth.signOut();
    if (error) notify(`Чыгуу мүмкүн болгон жок: ${error.message}`, "error");
  }

  async function changeOrderStatus(order, status) {
    const { error } = await client
      .from("orders")
      .update({ status })
      .eq("id", order.id);
    if (error)
      notify(`Заказдын статусу өзгөргөн жок: ${error.message}`, "error");
    else {
      setOrders((items) =>
        items.map((item) =>
          item.id === order.id ? { ...item, status } : item,
        ),
      );
      notify("Заказдын статусу өзгөрдү.");
    }
  }

  return (
    <main className="admin-shell">
      <div className="admin-topbar">
        <div>
          <a className="logo" href="/">
            Балама дүкөнү <span>♡</span>
          </a>
          <span className="admin-user">{session.user.email}</span>
        </div>
        <div className="admin-top-actions">
          <button
            className="filter"
            onClick={() => setAccountSettingsOpen(true)}
          >
            Аккаунт
          </button>
          <button className="filter" onClick={logout}>
            Чыгуу
          </button>
        </div>
      </div>
      <section className="admin-content">
        <div className="filters admin-tabs">
          <button
            className={view === "products" ? "filter active" : "filter"}
            onClick={() => setView("products")}
          >
            Товарлар
          </button>
          <button
            className={view === "orders" ? "filter active" : "filter"}
            onClick={() => setView("orders")}
          >
            Заказдар ({orders.length})
          </button>
        </div>
        {view === "orders" ? (
          <section className="orders-admin">
            <h1>Заказдар</h1>
            {ordersUnavailable && (
              <p className="admin-message error" role="alert">
                Заказдар бөлүмүн иштетүү үчүн Supabase’ке orders-migration.sql
                файлын жүргүзүңүз.
              </p>
            )}
            {orders.length ? (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Дата</th>
                      <th>Товарлар</th>
                      <th>Жалпы сумма</th>
                      <th>Статус</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => (
                      <tr key={order.id}>
                        <td data-label="Дата">
                          {new Date(order.created_at).toLocaleString("ky-KG")}
                        </td>
                        <td data-label="Товарлар">
                          {(order.items || [])
                            .map((item) => `${item.name} × ${item.quantity}`)
                            .join(", ")}
                        </td>
                        <td data-label="Жалпы сумма">
                          {Number(order.total).toLocaleString("ky-KG")} сом
                        </td>
                        <td data-label="Статус">
                          <select
                            value={order.status}
                            onChange={(event) =>
                              changeOrderStatus(order, event.target.value)
                            }
                          >
                            <option value="new">Жаңы</option>
                            <option value="confirmed">Ырасталды</option>
                            <option value="shipped">Жөнөтүлдү</option>
                            <option value="completed">Аяктады</option>
                            <option value="cancelled">Жокко чыгарылды</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>Азырынча заказ жок.</p>
            )}
          </section>
        ) : (
          <>
            <div className="admin-heading">
              <div>
                <span className="eyebrow">Дүкөндү башкаруу</span>
                <h1>Товарлар</h1>
              </div>
              <button
                className="button button-primary"
                onClick={() =>
                  setEditing({
                    ...EMPTY_PRODUCT,
                    category_id: categories[0]?.id || "",
                  })
                }
              >
                + Товар кошуу
              </button>
            </div>
            {message && (
              <p
                className={`admin-message ${messageType}`}
                role={messageType === "error" ? "alert" : "status"}
              >
                {message}
              </p>
            )}
            <label className="admin-search">
              Товар издөө
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Аты же категориясы"
              />
            </label>
            {loading ? (
              <p className="loading-message">Маалымат жүктөлүүдө…</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Товар</th>
                      <th>Категория</th>
                      <th>Баасы (сом)</th>
                      <th>Абалы</th>
                      <th>Аракеттер</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((product) => (
                      <tr key={product.id}>
                        <td data-label="Товар">
                          <div className="admin-product">
                            <img
                              src={
                                resolveProductImages(
                                  product.images || [],
                                  product.categories?.slug,
                                  product.name,
                                )[0] || ""
                              }
                              alt=""
                            />
                            <strong>{product.name}</strong>
                          </div>
                        </td>
                        <td data-label="Категория">
                          {product.categories?.name}
                        </td>
                        <td data-label="Баасы">
                          {priceId === product.id ? (
                            <input
                              className="inline-price"
                              type="number"
                              min="0"
                              value={priceEditing}
                              autoFocus
                              onChange={(event) =>
                                setPriceEditing(event.target.value)
                              }
                              onBlur={() => savePrice(product)}
                              onKeyDown={(event) =>
                                event.key === "Enter" &&
                                event.currentTarget.blur()
                              }
                            />
                          ) : (
                            <button
                              className="price-edit"
                              onClick={() => {
                                setPriceId(product.id);
                                setPriceEditing(String(product.price));
                              }}
                            >
                              {product.price.toLocaleString("ky-KG")} сом ✎
                            </button>
                          )}
                        </td>
                        <td data-label="Абалы">
                          {product.in_stock ? "В наличии" : "Түгөндү"}
                        </td>
                        <td data-label="Аракеттер">
                          <div className="admin-actions">
                            <button
                              className="filter"
                              onClick={() =>
                                setEditing({
                                  ...product,
                                  specsText: JSON.stringify(
                                    product.specs || {},
                                    null,
                                    2,
                                  ),
                                  images: product.images || [],
                                  old_price: product.old_price || "",
                                })
                              }
                            >
                              Өзгөртүү
                            </button>
                            <button
                              className="filter danger"
                              onClick={() => deleteProduct(product)}
                            >
                              Өчүрүү
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!filteredProducts.length && (
                  <p className="no-results">Товар табылган жок.</p>
                )}
              </div>
            )}
            <section className="category-admin">
              <div className="admin-section-heading">
                <div>
                  <span className="eyebrow">Каталог</span>
                  <h2>Категориялар</h2>
                </div>
              </div>
              <form className="category-add" onSubmit={addCategory}>
                <input
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                  placeholder="Жаңы категориянын аты"
                  required
                />
                <button className="button button-primary">Кошуу</button>
              </form>
              <div className="category-admin-list">
                {categories.map((category, index) => (
                  <div className="category-admin-row" key={category.id}>
                    <strong>{category.name}</strong>
                    <div>
                      <button
                        className="filter"
                        disabled={index === 0}
                        onClick={() => reorderCategory(category, -1)}
                        aria-label="Жогору жылдыруу"
                      >
                        ↑
                      </button>
                      <button
                        className="filter"
                        disabled={index === categories.length - 1}
                        onClick={() => reorderCategory(category, 1)}
                        aria-label="Төмөн жылдыруу"
                      >
                        ↓
                      </button>
                      <button
                        className="filter"
                        onClick={() => renameCategory(category)}
                      >
                        Атын өзгөртүү
                      </button>
                      <button
                        className="filter danger"
                        onClick={() => deleteCategory(category)}
                      >
                        Өчүрүү
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </section>
      {accountSettingsOpen && (
        <AdminAccountSettings
          session={session}
          onClose={() => setAccountSettingsOpen(false)}
        />
      )}
      {editing && (
        <ProductForm
          product={editing}
          categories={categories}
          busy={busy}
          onClose={() => setEditing(null)}
          onSubmit={async (values, files) => {
            setBusy(true);
            const uploaded = [];
            for (const file of files) {
              const extension =
                file.name
                  .split(".")
                  .pop()
                  ?.toLowerCase()
                  .replace(/[^a-z0-9]/g, "") || "jpg";
              const path = `${crypto.randomUUID()}.${extension}`;
              const { error: uploadError } = await client.storage
                .from("product-images")
                .upload(path, file, { upsert: false });
              if (uploadError) {
                notify(`Сүрөт жүктөлгөн жок: ${uploadError.message}`, "error");
                setBusy(false);
                return;
              }
              uploaded.push(
                client.storage.from("product-images").getPublicUrl(path).data
                  .publicUrl,
              );
            }
            const payload = {
              name: values.name.trim(),
              category_id: values.category_id,
              price: Number(values.price),
              old_price: values.old_price ? Number(values.old_price) : null,
              description: values.description.trim(),
              features: values.features
                .map((feature) => feature.trim())
                .filter(Boolean),
              specs: JSON.parse(values.specsText || "{}"),
              images: [
                ...resolveProductImages(
                  values.images,
                  categories.find((item) => item.id === values.category_id)
                    ?.slug,
                  values.name,
                ),
                ...uploaded,
              ],
              in_stock: values.in_stock,
              featured: values.featured,
              is_sample: false,
            };
            const result = values.id
              ? await client
                  .from("products")
                  .update(payload)
                  .eq("id", values.id)
              : await client.from("products").insert(payload);
            setBusy(false);
            if (result.error) {
              notify(`Товар сакталган жок: ${result.error.message}`, "error");
              return;
            }
            notify(values.id ? "Товар өзгөртүлдү." : "Товар кошулду.");
            setEditing(null);
            refresh();
          }}
        />
      )}
    </main>
  );
}

function ProductForm({ product, categories, busy, onClose, onSubmit }) {
  const [form, setForm] = useState({
    ...EMPTY_PRODUCT,
    ...product,
    features: product.features?.length ? product.features : [""],
    specsText:
      product.specsText || JSON.stringify(product.specs || {}, null, 2),
    images: resolveProductImages(
      product.images || [],
      product.categories?.slug,
      product.name,
    ),
    old_price: product.old_price || "",
  });
  const [files, setFiles] = useState([]);
  const [error, setError] = useState("");
  const previews = useMemo(
    () => files.map((file) => URL.createObjectURL(file)),
    [files],
  );
  useEffect(
    () => () => previews.forEach((url) => URL.revokeObjectURL(url)),
    [previews],
  );

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function submit(event) {
    event.preventDefault();
    try {
      const specs = JSON.parse(form.specsText || "{}");
      if (!specs || Array.isArray(specs) || typeof specs !== "object")
        throw new Error("Мүнөздөмөлөр JSON объект болушу керек.");
      if (!Number.isFinite(Number(form.price)) || Number(form.price) < 0)
        throw new Error("Бааны туура жазыңыз.");
      if (
        form.old_price &&
        (!Number.isFinite(Number(form.old_price)) ||
          Number(form.old_price) <= Number(form.price))
      )
        throw new Error("Эски баа азыркы баадан жогору болушу керек.");
      if (!form.images.length && !files.length)
        throw new Error("Товарга жок дегенде бир сүрөт кошуңуз.");
      setError("");
      onSubmit({ ...form, specsText: JSON.stringify(specs) }, files);
    } catch (issue) {
      setError(`Маалыматты текшериңиз: ${issue.message}`);
    }
  }

  return (
    <div
      className="admin-modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="admin-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
      >
        <div className="admin-modal-heading">
          <h2 id="product-form-title">
            {form.id ? "Товарды өзгөртүү" : "Жаңы товар"}
          </h2>
          <button className="icon-button" onClick={onClose} aria-label="Жабуу">
            ×
          </button>
        </div>
        <form className="admin-form product-form" onSubmit={submit}>
          <label>
            Товардын аты
            <input
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              required
            />
          </label>
          <label>
            Категория
            <select
              value={form.category_id}
              onChange={(event) => update("category_id", event.target.value)}
              required
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <div className="admin-two-fields">
            <label>
              Баасы (сом)
              <input
                type="number"
                min="0"
                step="1"
                value={form.price}
                onChange={(event) => update("price", event.target.value)}
                required
              />
            </label>
            <label>
              Эски баасы (арзандатуу)
              <input
                type="number"
                min="0"
                step="1"
                value={form.old_price}
                onChange={(event) => update("old_price", event.target.value)}
              />
            </label>
          </div>
          <label>
            Сүрөттөмө
            <textarea
              rows="3"
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
            />
          </label>
          <fieldset className="feature-editor">
            <legend>Өзгөчөлүктөрү</legend>
            {form.features.map((feature, index) => (
              <div className="feature-input" key={index}>
                <input
                  value={feature}
                  onChange={(event) =>
                    update(
                      "features",
                      form.features.map((value, i) =>
                        i === index ? event.target.value : value,
                      ),
                    )
                  }
                  placeholder="Өзгөчөлүк"
                />
                <button
                  type="button"
                  className="filter danger"
                  onClick={() =>
                    update(
                      "features",
                      form.features.filter((_, i) => i !== index),
                    )
                  }
                >
                  −
                </button>
              </div>
            ))}
            <button
              type="button"
              className="filter"
              onClick={() => update("features", [...form.features, ""])}
            >
              + Сап кошуу
            </button>
          </fieldset>
          <label>
            Мүнөздөмөлөр (JSON)
            <textarea
              rows="5"
              value={form.specsText}
              onChange={(event) => update("specsText", event.target.value)}
              placeholder={'{"Жаш курагы":"3–6"}'}
            />
          </label>
          <label>
            Сүрөттөрдү жүктөө
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(event) =>
                setFiles((current) => [
                  ...current,
                  ...Array.from(event.target.files || []),
                ])
              }
            />
          </label>
          <div className="image-preview-list">
            {form.images.map((image, index) => (
              <div key={`${image}-${index}`}>
                <img src={image} alt={`Тандалган сүрөт ${index + 1}`} />
                <button
                  type="button"
                  onClick={() =>
                    update(
                      "images",
                      form.images.filter((_, i) => i !== index),
                    )
                  }
                  aria-label="Сүрөттү алып салуу"
                >
                  ×
                </button>
              </div>
            ))}
            {previews.map((url, index) => (
              <div key={url}>
                <img src={url} alt={`Жаңы сүрөт ${index + 1}`} />
                <button
                  type="button"
                  onClick={() =>
                    setFiles((current) => current.filter((_, i) => i !== index))
                  }
                  aria-label="Сүрөттү алып салуу"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <label className="admin-checkbox">
            <input
              type="checkbox"
              checked={form.in_stock}
              onChange={(event) => update("in_stock", event.target.checked)}
            />{" "}
            В наличии
          </label>
          <label className="admin-checkbox">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(event) => update("featured", event.target.checked)}
            />{" "}
            Популярдуу
          </label>
          {error && (
            <p className="admin-message error" role="alert">
              {error}
            </p>
          )}
          <div className="admin-form-actions">
            <button type="button" className="filter" onClick={onClose}>
              Жокко чыгаруу
            </button>
            <button className="button button-primary" disabled={busy}>
              {busy ? "Сакталууда…" : "Сактоо"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
