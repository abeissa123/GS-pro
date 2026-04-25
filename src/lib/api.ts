import { collection, doc, getDocs, getDoc, setDoc, updateDoc, deleteDoc, query, where, orderBy, limit, serverTimestamp } from "firebase/firestore";
import { db, auth } from "./firebase";

function handleFirestoreError(error: any, operationType: 'create' | 'update' | 'delete' | 'list' | 'get' | 'write', path: string | null) {
  if (error instanceof Error && error.message.includes("Missing or insufficient permissions")) {
    const user = auth.currentUser;
    const errorInfo = {
      error: error.message,
      operationType,
      path,
      authInfo: user ? {
        userId: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        isAnonymous: user.isAnonymous,
        providerInfo: user.providerData.map(p => ({
          providerId: p.providerId,
          displayName: p.displayName,
          email: p.email
        }))
      } : null
    };
    throw new Error(JSON.stringify(errorInfo));
  }
  throw error;
}

function checkAuth() {
  if (!auth.currentUser) throw new Error("No user logged in");
  return auth.currentUser.uid;
}

export async function fetchStats() {
  const userId = checkAuth();
  try {
    const productsRef = collection(db, "products");
    const qProducts = query(productsRef, where("userId", "==", userId));
    const productsSnap = await getDocs(qProducts);
    
    let totalProducts = 0;
    let totalValue = 0;
    let lowStock = 0;

    productsSnap.forEach(docSnap => {
      const p = docSnap.data();
      totalProducts++;
      totalValue += (p.quantity || 0) * (p.price || 0);
      if ((p.quantity || 0) < 10) lowStock++;
    });

    const transactionsRef = collection(db, "transactions");
    const qTransactions = query(transactionsRef, where("userId", "==", userId));
    const transSnap = await getDocs(qTransactions);
    
    let recentTransactions = transSnap.docs.map(t => {
      const data = t.data();
      return { id: t.id, ...data } as any;
    });

    // Sort in memory to avoid needing a composite index
    recentTransactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    recentTransactions = recentTransactions.slice(0, 5);

    // Fetch product names for transactions to match the old SQLite join
    const productNames: Record<string, string> = {};
    productsSnap.forEach(docSnap => {
      productNames[docSnap.id] = docSnap.data().name;
    });

    recentTransactions = recentTransactions.map(t => ({
      ...t,
      name: productNames[t.productId] || "Produit inconnu"
    }));

    return { totalProducts, totalValue, lowStock, recentTransactions };
  } catch (error) {
    handleFirestoreError(error, 'list', '/products or /transactions');
    return { totalProducts: 0, totalValue: 0, lowStock: 0, recentTransactions: [] };
  }
}

export async function fetchProducts(): Promise<any[]> {
  const userId = checkAuth();
  try {
    const productsRef = collection(db, "products");
    const q = query(productsRef, where("userId", "==", userId));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data(),
    } as any));
  } catch (error) {
    handleFirestoreError(error, 'list', '/products');
    return [];
  }
}

export async function createProduct(data: any) {
  const userId = checkAuth();
  try {
    const newId = Math.random().toString(36).substring(2, 10);
    const dateAdded = new Date().toISOString();
    
    const productData = {
      userId,
      name: String(data.name || ''),
      quantity: Number(data.quantity) || 0,
      price: Number(data.price) || 0,
      category: String(data.category || 'Général'),
      dateAdded,
      posX: Number(data.posX) || 0,
      posY: Number(data.posY) || 0,
      posZ: Number(data.posZ) || 0,
      barcode: String(data.barcode || ""),
      batches: Array.isArray(data.batches) ? data.batches : []
    };
    
    await setDoc(doc(db, "products", newId), productData);

    if (productData.quantity > 0) {
      const tId = Math.random().toString(36).substring(2, 10);
      await setDoc(doc(db, "transactions", tId), {
        userId,
        productId: newId,
        type: 'in',
        quantity: productData.quantity,
        date: dateAdded
      });
    }

    return { id: newId, ...productData };
  } catch (error) {
    handleFirestoreError(error, 'create', '/products');
  }
}

export async function updateProduct(id: string, data: any) {
  const userId = checkAuth();
  try {
    const productRef = doc(db, "products", id);
    const productSnap = await getDoc(productRef);
    
    if (productSnap.exists()) {
      const currentData = productSnap.data();
      const newQuantity = data.quantity !== undefined ? Number(data.quantity) : currentData.quantity;
      
      const updatedData = {
        userId,
        name: data.name !== undefined ? String(data.name) : currentData.name,
        quantity: newQuantity,
        price: data.price !== undefined ? Number(data.price) : currentData.price,
        category: data.category !== undefined ? String(data.category) : currentData.category,
        dateAdded: currentData.dateAdded,
        posX: data.posX !== undefined ? Number(data.posX) : currentData.posX,
        posY: data.posY !== undefined ? Number(data.posY) : currentData.posY,
        posZ: data.posZ !== undefined ? Number(data.posZ) : currentData.posZ,
        barcode: data.barcode !== undefined ? String(data.barcode) : currentData.barcode,
        batches: data.batches !== undefined ? (Array.isArray(data.batches) ? data.batches : currentData.batches) : currentData.batches
      };

      await updateDoc(productRef, updatedData);

      if (currentData.quantity !== newQuantity) {
        const diff = newQuantity - currentData.quantity;
        const type = diff > 0 ? 'in' : 'out';
        const tId = Math.random().toString(36).substring(2, 10);
        await setDoc(doc(db, "transactions", tId), {
          userId,
          productId: id,
          type,
          quantity: Math.abs(diff),
          date: new Date().toISOString()
        });
      }
      return { message: "Product updated successfully" };
    }
  } catch (error) {
    handleFirestoreError(error, 'update', `/products/${id}`);
  }
}

export async function deleteProduct(id: string) {
  const userId = checkAuth();
  try {
    // Delete transactions manually if needed, normally a Cloud Function or batch is better,
    // but the rules don't strictly prevent deleting transactions.
    const transRef = collection(db, "transactions");
    const q = query(transRef, where("productId", "==", id));
    const transSnap = await getDocs(q);
    
    // We would need to delete each transaction, but let's just delete the product.
    // If we have to delete all transactions, we do them one by one.
    for (const d of transSnap.docs) {
      if (d.data().userId === userId) {
        await deleteDoc(d.ref);
      }
    }

    await deleteDoc(doc(db, "products", id));
    return { message: "Product deleted" };
  } catch (error) {
    handleFirestoreError(error, 'delete', `/products/${id}`);
  }
}

export async function deleteTransaction(id: string) {
  checkAuth();
  try {
    await deleteDoc(doc(db, "transactions", id));
    return { message: "Transaction deleted" };
  } catch (error) {
    handleFirestoreError(error, 'delete', `/transactions/${id}`);
  }
}
