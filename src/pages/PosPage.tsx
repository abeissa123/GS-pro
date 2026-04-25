import { useEffect, useState } from "react";
import { fetchProducts, updateProduct } from "../lib/api";
import { formatCurrency } from "../lib/utils";
import { ShoppingCart, Plus, Minus, X, CreditCard, Search, CheckCircle, Printer, ArrowLeft, ScanLine } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import BarcodeScanner from "../components/BarcodeScanner";

interface CartItem {
  product: any;
  cartQuantity: number;
}

export default function PosPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [lastSale, setLastSale] = useState<{ items: CartItem[], total: number } | null>(null);
  
  const loadProducts = () => {
    setLoading(true);
    fetchProducts()
      .then(setProducts)
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const addToCart = (product: any) => {
    if (product.quantity <= 0) return;
    if (lastSale) setLastSale(null);
    
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        if (existing.cartQuantity >= product.quantity) return prev; // Cannot add more than stock
        return prev.map(item => 
          item.product.id === product.id 
            ? { ...item, cartQuantity: item.cartQuantity + 1 }
            : item
        );
      }
      return [...prev, { product, cartQuantity: 1 }];
    });
  };

  const updateCartQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQ = item.cartQuantity + delta;
        if (newQ > 0 && newQ <= item.product.quantity) {
          return { ...item, cartQuantity: newQ };
        }
      }
      return item;
    }));
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    try {
      setLoading(true);

      for (const item of cart) {
        const product = item.product;
        const sellQty = item.cartQuantity;

        let remainingToDispatch = sellQty;
        let newBatches = [...(product.batches || [])];

        // Apply FIFO batch deduction
        if (newBatches.length > 0) {
          newBatches.sort((a, b) => {
            if (!a.expirationDate) return 1;
            if (!b.expirationDate) return -1;
            return new Date(a.expirationDate).getTime() - new Date(b.expirationDate).getTime();
          });

          for (let batch of newBatches) {
            if (remainingToDispatch <= 0) break;
            const deduct = Math.min(Number(batch.quantity) || 0, remainingToDispatch);
            batch.quantity = (Number(batch.quantity) || 0) - deduct;
            remainingToDispatch -= deduct;
          }
          newBatches = newBatches.filter(b => (Number(b.quantity) || 0) > 0);
        }

        const newQuantity = Math.max(0, product.quantity - sellQty);

        await updateProduct(product.id, { 
          ...product, 
          quantity: newQuantity,
          batches: newBatches 
        });
      }

      setLastSale({ items: [...cart], total: cartTotal });
      setCart([]);
      loadProducts();
    } catch (e) {
      console.error(e);
      alert("Erreur lors de la validation de la vente");
    } finally {
      setLoading(false);
    }
  };

  const generateInvoice = () => {
    if (!lastSale) return;
    
    const doc = new jsPDF();
    
    doc.setFontSize(22);
    doc.setTextColor(79, 70, 229); // Indigo 600
    doc.text("FACTURE", 105, 20, { align: "center" });
    
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    const dateStr = new Date().toLocaleDateString('fr-FR');
    const timeStr = new Date().toLocaleTimeString('fr-FR');
    doc.text(`Date : ${dateStr} à ${timeStr}`, 14, 32);
    doc.text(`Boutique : Stock3D Pro`, 14, 38);
    doc.text(`Facture N° : INV-${new Date().getTime().toString().slice(-6)}`, 14, 44);
    
    const tableColumn = ["Description", "Prix Unitaire", "Qté", "Montant"];
    const tableRows: any[] = [];

    lastSale.items.forEach(item => {
      const rowData = [
        item.product.name,
        formatCurrency(item.product.price),
        item.cartQuantity.toString(),
        formatCurrency(item.product.price * item.cartQuantity)
      ];
      tableRows.push(rowData);
    });

    autoTable(doc, {
      startY: 52,
      head: [tableColumn],
      body: tableRows,
      theme: 'striped',
      styles: { fontSize: 10, cellPadding: 4 },
      headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold' }, // Indigo-600
      columnStyles: {
        0: { cellWidth: 'auto' },
        1: { halign: 'right' },
        2: { halign: 'center' },
        3: { halign: 'right' },
      }
    });

    const finalY = (doc as any).lastAutoTable.finalY || 52;
    
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(0, 0, 0);
    doc.text(`Total Payé : ${formatCurrency(lastSale.total)}`, 196, finalY + 12, { align: "right" });
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(150, 150, 150);
    doc.text("Merci de votre visite et à bientôt !", 105, finalY + 30, { align: "center" });

    doc.autoPrint();
    window.open(doc.output('bloburl'), '_blank');
  };

  const handleScan = (scannedText: string) => {
    setIsScanning(false);
    const existing = products.find(p => p.barcode === scannedText || p.id === scannedText);
    if (existing) {
      if (existing.quantity > 0) {
        addToCart(existing);
      } else {
        alert("Ce produit est en rupture de stock !");
      }
    } else {
      alert("Produit inconnu dans la base de données.");
    }
  };

  const filteredProducts = products.filter(p => {
    if (p.quantity <= 0) return false;
    const s = search.toLowerCase();
    return p.name.toLowerCase().includes(s) || (p.barcode && p.barcode.includes(s));
  });

  const cartTotal = cart.reduce((acc, item) => acc + (item.product.price * item.cartQuantity), 0);

  return (
    <div className="flex flex-col md:flex-row gap-6 h-full min-h-[80vh]">
      {/* Products Section */}
      <div className="flex-1 flex flex-col bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="text" 
              placeholder="Rechercher pour vendre..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl pl-10 pr-12 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
            />
            <button 
              onClick={() => setIsScanning(true)} 
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 rounded-lg transition-colors"
              title="Scanner un produit"
            >
              <ScanLine className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading && cart.length === 0 ? (
            <div className="text-center py-12 text-gray-400">Chargement...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-12 text-gray-400">Aucun produit disponible en stock.</div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredProducts.map(p => {
                const inCart = cart.find(c => c.product.id === p.id)?.cartQuantity || 0;
                const remaining = p.quantity - inCart;

                return (
                  <div 
                    key={p.id}
                    onClick={() => remaining > 0 && addToCart(p)}
                    className={`relative p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${remaining > 0 ? 'bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-700 hover:border-indigo-500 hover:shadow-md' : 'bg-gray-50 dark:bg-zinc-800/50 border-gray-100 dark:border-zinc-800 opacity-50 cursor-not-allowed'}`}
                  >
                    <div>
                      <div className="text-xs font-semibold text-gray-400 dark:text-gray-500 mb-1">{p.category}</div>
                      <h3 className="font-semibold text-gray-800 dark:text-gray-200 leading-tight mb-2">{p.name}</h3>
                      <div className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(p.price)}</div>
                    </div>
                    <div className="mt-4 flex items-center justify-between text-sm">
                      <span className="text-gray-500 dark:text-gray-400">Stock: {p.quantity}</span>
                      {remaining <= 0 ? (
                        <span className="text-xs font-medium bg-rose-100 text-rose-600 px-2 py-0.5 rounded-full dark:bg-rose-500/20">Rupture</span>
                      ) : (
                        <span className="text-xs font-medium bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full dark:bg-emerald-500/20">{remaining} dispo</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cart Sidebar */}
      <div className="flex flex-col w-full md:w-96 bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 overflow-hidden shrink-0">
        
        {lastSale ? (
          <div className="flex-1 flex flex-col p-6 items-center justify-center text-center">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mb-4">
              <CheckCircle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">Vente Validée !</h2>
            <p className="text-gray-500 mb-6 flex flex-col gap-1">
              <span>Montant encaissé :</span>
              <span className="text-2xl font-black text-gray-900 dark:text-gray-100">{formatCurrency(lastSale.total)}</span>
            </p>
            <div className="flex flex-col w-full gap-3 mt-4">
              <button 
                onClick={generateInvoice}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors shadow-indigo-500/20 shadow-lg"
              >
                <Printer className="w-5 h-5" /> Imprimer la Facture
              </button>
              <button 
                onClick={() => setLastSale(null)}
                className="w-full py-3 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-gray-300 rounded-xl font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Nouvelle Vente
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="p-4 border-b border-gray-100 dark:border-zinc-800 flex items-center gap-3">
              <div className="p-2 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-lg">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <h2 className="font-bold text-lg">Panier (Vente)</h2>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400">
                  <ShoppingCart className="w-12 h-12 mb-4 opacity-20" />
                  <p>Le panier est vide</p>
                </div>
              ) : (
                cart.map(item => (
                  <div key={item.product.id} className="flex flex-col gap-2 p-3 bg-gray-50 dark:bg-zinc-800/50 rounded-xl border border-gray-100 dark:border-zinc-800">
                    <div className="flex justify-between items-start">
                      <h4 className="font-medium text-sm pr-2 leading-tight">{item.product.name}</h4>
                      <button onClick={() => removeFromCart(item.product.id)} className="text-gray-400 hover:text-rose-500 transition-colors">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-indigo-600 dark:text-indigo-400 font-bold text-sm">
                        {formatCurrency(item.product.price * item.cartQuantity)}
                      </div>
                      <div className="flex items-center gap-3 bg-white dark:bg-zinc-900 rounded-lg p-1 border border-gray-200 dark:border-zinc-700">
                        <button 
                          onClick={() => updateCartQuantity(item.product.id, -1)}
                          className="p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-md transition-colors"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-sm font-semibold w-4 text-center">{item.cartQuantity}</span>
                        <button 
                          onClick={() => updateCartQuantity(item.product.id, 1)}
                          disabled={item.cartQuantity >= item.product.quantity}
                          className="p-1 text-gray-500 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-md transition-colors disabled:opacity-30"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-gray-100 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/30">
              <div className="flex justify-between items-center mb-4">
                <span className="text-gray-500 font-medium">Total</span>
                <span className="text-2xl font-black text-gray-900 dark:text-gray-100">
                  {formatCurrency(cartTotal)}
                </span>
              </div>
              <button 
                onClick={handleCheckout}
                disabled={cart.length === 0 || loading}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CreditCard className="w-5 h-5" /> Valider l'encaissement
              </button>
            </div>
          </>
        )}
      </div>

      {isScanning && (
        <BarcodeScanner 
          onResult={handleScan} 
          onClose={() => setIsScanning(false)} 
        />
      )}
    </div>
  );
}
