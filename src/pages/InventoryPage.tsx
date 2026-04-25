import { useEffect, useState } from "react";
import { fetchProducts, createProduct, updateProduct, deleteProduct } from "../lib/api";
import { formatCurrency, cn } from "../lib/utils";
import { Plus, Edit2, Trash2, Box, ScanLine, Download, ChevronDown, FileText, FileSpreadsheet, PackageMinus, AlertTriangle, CalendarDays, KeyRound, PlusCircle, XCircle, Search } from "lucide-react";
import BarcodeScanner from "../components/BarcodeScanner";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function InventoryPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Dispatch Modal state
  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [dispatchProduct, setDispatchProduct] = useState<any | null>(null);
  const [dispatchQuantity, setDispatchQuantity] = useState(1);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [productToDelete, setProductToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Form state
  const [name, setName] = useState("");
  const [barcode, setBarcode] = useState("");
  const [quantity, setQuantity] = useState(0);
  const [price, setPrice] = useState(0);
  const [category, setCategory] = useState("Général");
  const [batches, setBatches] = useState<any[]>([]);

  const loadProducts = () => {
    setLoading(true);
    fetchProducts()
      .then(setProducts)
      .catch((err) => console.warn("Fetch products warning:", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = { name, quantity, price, category, barcode, batches };
      if (editingId) {
        await updateProduct(editingId, data);
      } else {
        await createProduct({ ...data, posX: Math.random() * 10 - 5, posZ: Math.random() * 10 - 5 });
      }
      setIsModalOpen(false);
      resetForm();
      loadProducts();
    } catch (e) {
      console.warn("Submit product warning:", e);
      alert("Erreur lors de l'enregistrement");
    }
  };

  const handleDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchProduct) return;
    try {
      let remainingToDispatch = dispatchQuantity;
      let newBatches = [...(dispatchProduct.batches || [])];

      if (newBatches.length > 0) {
        // Sort batches by expiration date (FIFO)
        newBatches.sort((a, b) => {
          if (!a.expirationDate) return 1;
          if (!b.expirationDate) return -1;
          return new Date(a.expirationDate).getTime() - new Date(b.expirationDate).getTime();
        });

        // Deduct from batches
        for (let batch of newBatches) {
          if (remainingToDispatch <= 0) break;
          const deduct = Math.min(Number(batch.quantity) || 0, remainingToDispatch);
          batch.quantity = (Number(batch.quantity) || 0) - deduct;
          remainingToDispatch -= deduct;
        }

        // Clean up empty batches
        newBatches = newBatches.filter(b => (Number(b.quantity) || 0) > 0);
      }

      const newQuantity = Math.max(0, dispatchProduct.quantity - dispatchQuantity);

      await updateProduct(dispatchProduct.id, { 
        ...dispatchProduct, 
        quantity: newQuantity,
        batches: newBatches 
      });
      
      setIsDispatchModalOpen(false);
      setDispatchProduct(null);
      setDispatchQuantity(1);
      loadProducts();
    } catch (e) {
      console.warn("Dispatch warning:", e);
      alert("Erreur lors de la sortie de stock");
    }
  };

  const openDispatchModal = (p: any) => {
    setDispatchProduct(p);
    setDispatchQuantity(1);
    setIsDispatchModalOpen(true);
  };

  const handleEdit = (p: any) => {
    setEditingId(p.id);
    setName(p.name);
    setBarcode(p.barcode || "");
    setQuantity(p.quantity);
    setPrice(p.price);
    setCategory(p.category);
    setBatches(p.batches || []);
    setIsModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!productToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteProduct(productToDelete.id);
      loadProducts();
      setProductToDelete(null);
    } catch (e) {
      console.warn("Delete warning:", e);
      alert("Erreur lors de la suppression du produit.");
    } finally {
      setIsDeleting(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setBarcode("");
    setQuantity(0);
    setPrice(0);
    setCategory("Général");
    setBatches([]);
  };

  const openNewForm = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleScan = async (scannedText: string) => {
    setIsScanning(false);
    const existing = products.find(p => p.barcode === scannedText || p.id === scannedText);
    if (existing) {
      // Product found, instead of edit, let's open the Dispatch/Edit choice, 
      // but to keep it simple, we'll open Edit for now. (User can change quantity there)
      handleEdit(existing);
    } else {
      // Product not found, open new form with barcode pre-filled
      resetForm();
      setBarcode(scannedText);
      setName("Recherche en cours...");
      setIsModalOpen(true);

      try {
        // 1. Fetch from Open Food Facts API (Alimentaire)
        const foodRes = await fetch("https://world.openfoodfacts.org/api/v0/product/" + scannedText + ".json");
        if (foodRes.ok) {
          const data = await foodRes.json();
          if (data?.status === 1 && data?.product?.product_name) {
            const brand = data.product.brands ? " - " + data.product.brands.split(',')[0] : "";
            setName(data.product.product_name + brand);
            const firstCategory = (data.product.categories || "").split(',')[0].trim();
            if (firstCategory) setCategory(firstCategory);
            return;
          }
        }

        // 2. Fetch from Open Beauty Facts (Cosmétique)
        const beautyRes = await fetch("https://world.openbeautyfacts.org/api/v0/product/" + scannedText + ".json");
        if (beautyRes.ok) {
          const data = await beautyRes.json();
          if (data?.status === 1 && data?.product?.product_name) {
            const brand = data.product.brands ? " - " + data.product.brands.split(',')[0] : "";
            setName(data.product.product_name + brand);
            const firstCategory = (data.product.categories || "").split(',')[0].trim();
            if (firstCategory) setCategory(firstCategory);
            return;
          }
        }

        // 3. Fetch from Open Products Facts (Autres produits divers)
        const prodRes = await fetch("https://world.openproductsfacts.org/api/v0/product/" + scannedText + ".json");
        if (prodRes.ok) {
          const data = await prodRes.json();
          if (data?.status === 1 && data?.product?.product_name) {
            const brand = data.product.brands ? " - " + data.product.brands.split(',')[0] : "";
            setName(data.product.product_name + brand);
            const firstCategory = (data.product.categories || "").split(',')[0].trim();
            if (firstCategory) setCategory(firstCategory);
            return;
          }
        }

        // 4. Fetch from UPCItemDB (Produits commerciaux globaux)
        const upcRes = await fetch("https://api.upcitemdb.com/prod/trial/lookup?upc=" + scannedText);
        if (upcRes.ok) {
          const data = await upcRes.json();
          if (data?.code === 'OK' && data?.items && data.items.length > 0) {
            const item = data.items[0];
            setName(item.title);
            const catInfo = item.category ? item.category.split('>').pop().trim() : "";
            if (catInfo) setCategory(catInfo);
            return;
          }
        }

        // Si introuvable dans toutes les bases
        setName("");
      } catch (err) {
        console.warn("Scanner fetch warning:", err);
        setName("");
      }
    }
  };

  const exportCSV = () => {
    const headers = ['Nom', 'Code-barres', 'Catégorie', 'Prix (CFA)', 'Quantité'];
    const rows = products.map(p => [
      '"' + (p.name || '').replace(/"/g, '""') + '"',
      '"' + (p.barcode || '').replace(/"/g, '""') + '"',
      '"' + (p.category || '').replace(/"/g, '""') + '"',
      p.price,
      p.quantity
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\\uFEFF" 
      + headers.join(',') + '\\n' 
      + rows.map(r => r.join(',')).join('\\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "inventaire_stock3d.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setIsExportMenuOpen(false);
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text("Inventaire Stock3D Pro", 14, 15);
    
    autoTable(doc, {
      head: [['Nom', 'Code-barres', 'Catégorie', 'Prix (CFA)', 'Quantité']],
      body: products.map(p => [
        p.name, 
        p.barcode || '-', 
        p.category, 
        formatCurrency(p.price).replace(/\\s*F\\u202FCFA|\\s*CFA/g, ''),
        p.quantity
      ]),
      startY: 20
    });

    doc.save("inventaire_stock3d.pdf");
    setIsExportMenuOpen(false);
  };

  const filteredProducts = products.filter(p => {
    const q = searchQuery.toLowerCase();
    return p.name.toLowerCase().includes(q) || (p.barcode && p.barcode.toLowerCase().includes(q)) || p.category.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Inventaire</h2>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Gérez vos articles, prix et quantités.</p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
          <div className="relative">
            <button
              onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
              className="flex justify-center items-center gap-2 bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-700 px-4 py-2.5 rounded-xl font-medium transition-colors shadow-sm"
            >
              <Download className="w-5 h-5" />
              <span className="hidden sm:inline">Exporter</span>
              <ChevronDown className={cn("w-4 h-4 transition-transform", isExportMenuOpen && "rotate-180")} />
            </button>
            {isExportMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setIsExportMenuOpen(false)}></div>
                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 rounded-xl shadow-xl z-40 overflow-hidden">
                  <button 
                    onClick={exportCSV} 
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-700 transition-colors text-left"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                    Format CSV
                  </button>
                  <button 
                    onClick={exportPDF} 
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-zinc-700 transition-colors text-left border-t border-gray-100 dark:border-zinc-700"
                  >
                    <FileText className="w-4 h-4 text-rose-500" />
                    Format PDF
                  </button>
                </div>
              </>
            )}
          </div>
          
          <button
            onClick={() => setIsScanning(true)}
            className="flex flex-1 md:flex-none justify-center items-center gap-2 bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-700 px-4 py-2.5 rounded-xl font-medium transition-colors shadow-sm"
          >
            <ScanLine className="w-5 h-5" />
            Scanner
          </button>
          <button
            onClick={openNewForm}
            className="flex-1 md:flex-none flex justify-center items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-medium transition-colors shadow-sm shadow-indigo-500/20"
          >
            <Plus className="w-5 h-5" />
            Nouveau Produit
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 overflow-hidden mb-6">
        <div className="p-4 border-b border-gray-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="text" 
              placeholder="Rechercher par nom, code-barres ou catégorie..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-12 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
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
        
        {loading ? (
          <div className="p-12 text-center">Chargement...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-zinc-800/50 text-gray-500 dark:text-gray-400 text-sm border-b border-gray-100 dark:border-zinc-800">
                  <th className="px-6 py-4 font-medium">Nom</th>
                  <th className="px-6 py-4 font-medium">Code-barres</th>
                  <th className="px-6 py-4 font-medium">Catégorie</th>
                  <th className="px-6 py-4 font-medium">Prix</th>
                  <th className="px-6 py-4 font-medium">Stock</th>
                  <th className="px-6 py-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                      <Box className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                      <p>{searchQuery ? "Aucun produit ne correspond à votre recherche." : "Aucun produit dans l'inventaire."}</p>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors group">
                      <td className="px-6 py-4 font-medium">{p.name}</td>
                      <td className="px-6 py-4 text-gray-500 dark:text-gray-400 text-sm">{p.barcode || '—'}</td>
                      <td className="px-6 py-4">
                        <span className="bg-gray-100 dark:bg-zinc-800 px-2.5 py-1 rounded-md text-xs font-medium">
                          {p.category}
                        </span>
                      </td>
                      <td className="px-6 py-4">{formatCurrency(p.price)}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <span className={cn('font-medium', p.quantity < 10 && 'text-rose-500')}>
                            {p.quantity}
                          </span>
                          {p.batches && p.batches.length > 0 && (
                            <span className="flex items-center gap-1 text-[10px] bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded-md font-semibold">
                              <Box className="w-3 h-3" /> {p.batches.length} Lot(s)
                            </span>
                          )}
                          {p.batches && p.batches.some((b: any) => {
                            if (!b.expirationDate) return false;
                            const days = (new Date(b.expirationDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24);
                            return days <= 30 && days >= 0;
                          }) && (
                            <span className="flex items-center gap-1 text-[10px] bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 rounded-md font-semibold" title="Date de péremption proche (< 30 jours)">
                              <CalendarDays className="w-3 h-3" /> Exp. proche
                            </span>
                          )}
                          {p.batches && p.batches.some((b: any) => {
                            if (!b.expirationDate) return false;
                            return new Date(b.expirationDate).getTime() < new Date().getTime();
                          }) && (
                            <span className="flex items-center gap-1 text-[10px] bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 px-1.5 py-0.5 rounded-md font-bold" title="Lot périmé">
                              <AlertTriangle className="w-3 h-3" /> Périmé
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                          <button onClick={() => openDispatchModal(p)} className="p-2 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/10 rounded-lg transition-colors" title="Sortie de stock">
                            <PackageMinus className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleEdit(p)} className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/10 rounded-lg transition-colors" title="Modifier">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => setProductToDelete(p)} className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors" title="Supprimer">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isDispatchModalOpen && dispatchProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-3xl shadow-xl border border-gray-100 dark:border-zinc-800 overflow-hidden transform scale-100 transition-transform">
            <div className="p-6 border-b border-gray-100 dark:border-zinc-800 flex justify-between items-center bg-amber-50 dark:bg-amber-500/10">
              <h3 className="text-xl font-bold text-amber-800 dark:text-amber-500">Sortie de Stock</h3>
            </div>
            <form onSubmit={handleDispatchSubmit} className="p-6 space-y-4">
              <div className="bg-gray-50 dark:bg-zinc-800 p-4 rounded-xl border border-gray-100 dark:border-zinc-700">
                <p className="text-sm text-gray-500 dark:text-gray-400">Produit sélectionné</p>
                <p className="font-semibold text-lg">{dispatchProduct.name}</p>
                <p className="text-sm font-medium mt-1">Stock actuel : <span className={dispatchProduct.quantity < 10 ? 'text-rose-500' : 'text-emerald-500'}>{dispatchProduct.quantity}</span></p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Quantité à sortir</label>
                <input 
                  type="number" required min="1" max={dispatchProduct.quantity} value={dispatchQuantity} onChange={e => setDispatchQuantity(Number(e.target.value))}
                  className="w-full px-4 py-3 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none text-lg font-medium"
                />
              </div>
              
              <div className="pt-4 flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsDispatchModalOpen(false)}
                  className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-gray-300 rounded-xl font-medium transition-colors"
                >
                  Annuler
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-medium transition-colors shadow-sm"
                >
                  Valider la sortie
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-3xl shadow-xl border border-gray-100 dark:border-zinc-800 overflow-hidden transform scale-100 transition-transform">
            <div className="p-6 border-b border-gray-100 dark:border-zinc-800 flex justify-between items-center bg-gray-50 dark:bg-zinc-800">
              <h3 className="text-xl font-bold">{editingId ? 'Modifier' : 'Ajouter'} un Produit</h3>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nom du produit</label>
                <input 
                  type="text" required value={name} onChange={e => setName(e.target.value)}
                  className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Code-barres (optionnel)</label>
                <div className="relative">
                  <input 
                    type="text" value={barcode} onChange={e => setBarcode(e.target.value)}
                    placeholder="Saisissez ou scannez"
                    className="w-full pl-4 pr-10 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                  <button type="button" onClick={() => { setIsModalOpen(false); setIsScanning(true); }} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-indigo-600 transition-colors">
                    <ScanLine className="w-5 h-5" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Catégorie</label>
                <input 
                  type="text" required value={category} onChange={e => setCategory(e.target.value)}
                  className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Quantité {batches.length > 0 ? '(Auto)' : ''}
                  </label>
                  <input 
                    type="number" required min="0" value={quantity} onChange={e => setQuantity(Number(e.target.value))}
                    disabled={batches.length > 0}
                    className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Prix (CFA)</label>
                  <input 
                    type="number" required min="0" step="any" value={price} onChange={e => setPrice(Number(e.target.value))}
                    className="w-full px-4 py-2 bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>

              {/* Batches / Lots Section */}
              <div className="border-t border-gray-100 dark:border-zinc-800 pt-4 mt-2">
                <div className="flex justify-between items-center mb-3">
                  <span className="block text-sm font-medium text-gray-700 dark:text-gray-300">Gestion des Lots (Péremption)</span>
                  <button 
                    type="button"
                    onClick={() => setBatches([...batches, { id: Math.random().toString(), batchNumber: '', expirationDate: '', quantity: 1 }])}
                    className="text-indigo-600 hover:text-indigo-700 flex items-center gap-1 text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 px-2 py-1 rounded-lg transition-colors"
                  >
                    <PlusCircle className="w-3 h-3" /> Ajouter un Lot
                  </button>
                </div>
                
                {batches.length > 0 ? (
                  <div className="space-y-3">
                    {batches.map((batch, index) => (
                      <div key={batch.id || index} className="flex gap-2 items-start bg-gray-50 dark:bg-zinc-800 p-2 rounded-xl border border-gray-100 dark:border-zinc-700">
                        <div className="flex-1 space-y-2">
                          <input 
                            type="text" placeholder="N° Lot" value={batch.batchNumber} 
                            onChange={(e) => {
                              const newBatches = [...batches];
                              newBatches[index].batchNumber = e.target.value;
                              setBatches(newBatches);
                            }}
                            className="w-full px-2 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-md focus:ring-1 focus:ring-indigo-500 outline-none"
                          />
                          <div className="flex gap-2">
                            <input 
                              type="date" value={batch.expirationDate} 
                              onChange={(e) => {
                                const newBatches = [...batches];
                                newBatches[index].expirationDate = e.target.value;
                                setBatches(newBatches);
                              }}
                              className="w-full px-2 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-md focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                            <input 
                              type="number" placeholder="Qté" min="1" value={batch.quantity} 
                              onChange={(e) => {
                                const newBatches = [...batches];
                                newBatches[index].quantity = Number(e.target.value);
                                setBatches(newBatches);
                                // Auto-update total quantity
                                setQuantity(newBatches.reduce((acc, b) => acc + (Number(b.quantity) || 0), 0));
                              }}
                              className="w-20 px-2 py-1.5 text-sm bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 rounded-md focus:ring-1 focus:ring-indigo-500 outline-none"
                            />
                          </div>
                        </div>
                        <button 
                          type="button" 
                          onClick={() => {
                            const newBatches = batches.filter((_, i) => i !== index);
                            setBatches(newBatches);
                            setQuantity(newBatches.reduce((acc, b) => acc + (Number(b.quantity) || 0), 0));
                          }}
                          className="p-1.5 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-500/20 rounded-md transition-colors"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400 italic">Aucun lot défini. La quantité est globale.</p>
                )}
              </div>
              
              <div className="pt-4 flex gap-3">
                <button 
                  type="button" 
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-gray-300 rounded-xl font-medium transition-colors"
                >
                  Annuler
                </button>
                <button 
                  type="submit"
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium transition-colors shadow-sm"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {productToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-sm rounded-3xl shadow-xl border border-gray-100 dark:border-zinc-800 overflow-hidden transform scale-100 transition-transform">
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-rose-100 dark:bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Confirmer la suppression</h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                Êtes-vous sûr de vouloir supprimer le produit <span className="font-semibold text-gray-700 dark:text-gray-300">"{productToDelete.name}"</span> ? Cette action est irréversible.
              </p>
            </div>
            <div className="p-6 pt-0 flex gap-3">
              <button 
                onClick={() => setProductToDelete(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-gray-300 rounded-xl font-medium transition-colors disabled:opacity-50"
              >
                Annuler
              </button>
              <button 
                onClick={confirmDelete}
                disabled={isDeleting}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-medium transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isDeleting && <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
                {isDeleting ? "Suppression..." : "Supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isScanning && (
        <BarcodeScanner 
          onResult={handleScan} 
          onClose={() => setIsScanning(false)} 
        />
      )}
    </div>
  );
}
