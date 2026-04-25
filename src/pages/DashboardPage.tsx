import { useEffect, useState } from "react";
import { fetchStats, deleteTransaction } from "../lib/api";
import { formatCurrency } from "../lib/utils";
import { Package, TrendingUp, AlertOctagon, Activity, FileText, Trash2, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function DashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [transactionToDelete, setTransactionToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadStats = () => {
    setLoading(true);
    fetchStats()
      .then(setStats)
      .catch((err) => console.warn("Stats fetch warning:", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
  }, []);

  const confirmDeleteTransaction = async () => {
    if (!transactionToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteTransaction(transactionToDelete);
      loadStats(); // Reload to refresh list
      setTransactionToDelete(null);
    } catch (err) {
      console.warn("Delete transaction warning:", err);
      alert("Erreur lors de la suppression de la transaction.");
    } finally {
      setIsDeleting(false);
    }
  };

  const exportTransactionsPDF = () => {
    if (!stats?.recentTransactions) return;
    
    const doc = new jsPDF();
    doc.text("Historique des Transactions Récentes", 14, 15);
    
    autoTable(doc, {
      head: [['Produit', 'Type', 'Quantité', 'Date']],
      body: stats.recentTransactions.map((t: any) => [
        t.name, 
        t.type === 'in' ? 'Entrée' : 'Sortie', 
        t.quantity,
        format(new Date(t.date), 'dd/MM/yyyy HH:mm', { locale: fr })
      ]),
      startY: 20
    });

    doc.save("transactions_recentes.pdf");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Vue d'ensemble</h2>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Gérez votre stock et analysez vos performances.</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-xl">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Produits</p>
              <h3 className="text-2xl font-bold">{stats?.totalProducts || 0}</h3>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Valeur Totale</p>
              <h3 className="text-2xl font-bold">{formatCurrency(stats?.totalValue || 0)}</h3>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-xl">
              <AlertOctagon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Stock Faible</p>
              <h3 className="text-2xl font-bold">{stats?.lowStock || 0}</h3>
            </div>
          </div>
        </div>
        
        <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Activité Récents</p>
              <h3 className="text-2xl font-bold">{stats?.recentTransactions?.length || 0}</h3>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800 overflow-hidden">
        <div className="p-4 md:p-6 border-b border-gray-100 dark:border-zinc-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h3 className="text-lg font-semibold">Transactions Récentes</h3>
          <button
            onClick={exportTransactionsPDF}
            className="flex items-center gap-2 bg-white dark:bg-zinc-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-700 px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm"
          >
            <FileText className="w-4 h-4 text-rose-500" />
            Exporter PDF
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-zinc-800/50 text-gray-500 dark:text-gray-400 text-sm">
                <th className="px-6 py-4 font-medium">Produit</th>
                <th className="px-6 py-4 font-medium">Type</th>
                <th className="px-6 py-4 font-medium">Quantité</th>
                <th className="px-6 py-4 font-medium">Date</th>
                <th className="px-6 py-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
              {stats?.recentTransactions?.map((t: any) => (
                <tr key={t.id} className="hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors group">
                  <td className="px-6 py-4 font-medium">{t.name}</td>
                  <td className="px-6 py-4">
                    <span className={
                      t.type === 'in' 
                        ? 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400'
                        : 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-400'
                    }>
                      {t.type === 'in' ? 'Entrée' : 'Sortie'}
                    </span>
                  </td>
                  <td className="px-6 py-4">{t.quantity}</td>
                  <td className="px-6 py-4 text-gray-500 dark:text-gray-400 text-sm">
                    {format(new Date(t.date), 'dd MMM yyyy HH:mm', { locale: fr })}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => setTransactionToDelete(t.id)}
                      className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-lg transition-colors opacity-100 md:opacity-0 md:group-hover:opacity-100"
                      title="Supprimer la transaction"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {(!stats?.recentTransactions || stats.recentTransactions.length === 0) && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                    Aucune transaction récente
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {transactionToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-sm">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-sm rounded-3xl shadow-xl border border-gray-100 dark:border-zinc-800 overflow-hidden transform scale-100 transition-transform">
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-rose-100 dark:bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Confirmer la suppression</h3>
              <p className="text-gray-500 dark:text-gray-400 text-sm">
                Êtes-vous sûr de vouloir supprimer cette transaction de l'historique ? Cette action est irréversible.
              </p>
            </div>
            <div className="p-6 pt-0 flex gap-3">
              <button 
                onClick={() => setTransactionToDelete(null)}
                disabled={isDeleting}
                className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-gray-300 rounded-xl font-medium transition-colors disabled:opacity-50"
              >
                Annuler
              </button>
              <button 
                onClick={confirmDeleteTransaction}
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
    </div>
  );
}
