async function safeFetch(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP error: ${res.status}`);
  
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    // Return a structured error to avoid raw JSON parse exceptions in logs
    throw new Error(`Invalid JSON response from ${url}: ${text.substring(0, 20)}...`);
  }
}

export async function fetchStats() {
  return safeFetch("/api/stats");
}

export async function fetchProducts() {
  const products = await safeFetch("/api/products");
  return products.map((p: any) => ({
    ...p,
    batches: typeof p.batches === 'string' ? JSON.parse(p.batches) : (p.batches || [])
  }));
}

export async function createProduct(data: any) {
  return safeFetch("/api/products", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function updateProduct(id: string, data: any) {
  return safeFetch("/api/products/" + id, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export async function deleteProduct(id: string) {
  return safeFetch("/api/products/" + id, {
    method: "DELETE",
  });
}

export async function deleteTransaction(id: string) {
  return safeFetch("/api/transactions/" + id, {
    method: "DELETE",
  });
}
