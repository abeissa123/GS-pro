import { useEffect, useState, useRef } from "react";
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from "react-router-dom";
import { Package, LayoutDashboard, Box, Search, Bell, AlertTriangle, CreditCard, LogOut } from "lucide-react";
import DashboardPage from "./pages/DashboardPage";
import InventoryPage from "./pages/InventoryPage";
import Warehouse3DPage from "./pages/Warehouse3DPage";
import PosPage from "./pages/PosPage";
import { cn } from "./lib/utils";
import { fetchProducts } from "./lib/api";
import { auth, loginWithGoogle, logout } from "./lib/firebase";
import { onAuthStateChanged, User } from "firebase/auth";

function Navigation() {
  const location = useLocation();
  const isActive = (path: string) => location.pathname === path;

  return (
    <>
      <aside className="hidden md:flex flex-col w-64 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-r border-gray-200/50 dark:border-zinc-800/50 h-screen fixed">
        <div className="p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
              <Box className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-500 to-purple-600">
              Stock3D Pro
            </h1>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2">
          <Link
            to="/"
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
              isActive('/') 
                ? 'bg-indigo-50/80 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 font-medium shadow-sm' 
                : 'text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-zinc-800/50'
            )}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span>Dashboard</span>
          </Link>
          <Link
            to="/pos"
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
              isActive('/pos') 
                ? 'bg-indigo-50/80 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 font-medium shadow-sm' 
                : 'text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-zinc-800/50'
            )}
          >
            <CreditCard className="w-5 h-5" />
            <span>Vente / Caisse</span>
          </Link>
          <Link
            to="/inventory"
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
              isActive('/inventory') 
                ? 'bg-indigo-50/80 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 font-medium shadow-sm' 
                : 'text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-zinc-800/50'
            )}
          >
            <Package className="w-5 h-5" />
            <span>Inventaire</span>
          </Link>
          <Link
            to="/warehouse"
            className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
              isActive('/warehouse') 
                ? 'bg-indigo-50/80 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 font-medium shadow-sm' 
                : 'text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-zinc-800/50'
            )}
          >
            <Box className="w-5 h-5" />
            <span>Entrepôt 3D</span>
          </Link>
        </nav>
        
        <div className="p-4 border-t border-gray-100 dark:border-zinc-800">
          <button 
            onClick={logout}
            className="flex items-center gap-3 px-4 py-3 w-full rounded-xl text-gray-600 hover:bg-red-50 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-500/10 dark:hover:text-red-400 transition-all duration-200"
          >
            <LogOut className="w-5 h-5" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-t border-gray-200/50 dark:border-zinc-800/50 z-50 pb-safe">
        <ul className="flex justify-around items-center p-3">
          <li>
            <Link to="/" className={cn("flex flex-col items-center gap-1 p-2 rounded-xl transition-colors", isActive('/') ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400')}>
              <LayoutDashboard className="w-6 h-6" />
              <span className="text-[10px] font-medium">Dash</span>
            </Link>
          </li>
          <li>
            <Link to="/pos" className={cn("flex flex-col items-center gap-1 p-2 rounded-xl transition-colors", isActive('/pos') ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400')}>
              <CreditCard className="w-6 h-6" />
              <span className="text-[10px] font-medium">Vente</span>
            </Link>
          </li>
          <li>
            <Link to="/inventory" className={cn("flex flex-col items-center gap-1 p-2 rounded-xl transition-colors", isActive('/inventory') ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400')}>
              <Package className="w-6 h-6" />
              <span className="text-[10px] font-medium">Stock</span>
            </Link>
          </li>
          <li>
            <Link to="/warehouse" className={cn("flex flex-col items-center gap-1 p-2 rounded-xl transition-colors", isActive('/warehouse') ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400')}>
              <Box className="w-6 h-6" />
              <span className="text-[10px] font-medium">3D View</span>
            </Link>
          </li>
        </ul>
      </nav>
    </>
  );
}

function Topbar() {
  const [lowStockAlerts, setLowStockAlerts] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>('default');
  const notifiedProductsRef = useRef<Set<string>>(new Set());
  const navigate = useNavigate();
  const user = auth.currentUser;

  const getInitials = (name: string | null) => {
    if (!name) return "U";
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  };

  useEffect(() => {
    // Check if browser supports notifications
    if ('Notification' in window) {
      setNotificationPermission(Notification.permission);
    }

    const checkAlerts = async () => {
      try {
        const data = await fetchProducts();
        if (Array.isArray(data)) {
          const lowStock = data.filter((p: any) => p.quantity < 10);
          setLowStockAlerts(lowStock);

          // Trigger native push notifications if enabled
          if ('Notification' in window && Notification.permission === 'granted') {
            const newAlerts = lowStock.filter(p => !notifiedProductsRef.current.has(p.id));
            if (newAlerts.length > 0) {
              newAlerts.forEach(p => {
                new Notification("Rupture de stock imminente", {
                  body: `Attention : Il ne reste que ${p.quantity} unité(s) de "${p.name}".`,
                  icon: "/vite.svg", // Use your app's icon here
                });
                notifiedProductsRef.current.add(p.id);
              });
            }
          }
        }
      } catch (err) {
        // Silently catch fetch errors during background checks.
      }
    };
    checkAlerts();
    const interval = setInterval(checkAlerts, 10000);
    return () => clearInterval(interval);
  }, []);

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      alert("Ce navigateur ne supporte pas les notifications.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
      if (permission === 'granted') {
        alert("Les notifications système sont activées !");
      } else if (permission === 'denied') {
        alert("Vous avez refusé les notifications dans votre navigateur.");
      }
    } catch (err) {
      alert("Impossible de demander l'autorisation. Ouvrez l'application dans un nouvel onglet.");
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-b border-gray-200/50 dark:border-zinc-800/50 h-16 px-4 md:px-8 flex items-center justify-between">
      <div className="md:invisible flex items-center gap-2">
        <div className="w-8 h-8 md:w-10 md:h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
          <Box className="w-5 h-5 md:w-6 md:h-6" />
        </div>
      </div>
      
      <div className="flex-1 max-w-xl px-4 hidden md:block">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input 
            type="text" 
            placeholder="Rechercher un produit, une référence..." 
            className="w-full bg-gray-100/50 dark:bg-zinc-800/50 border-none rounded-xl pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:bg-white dark:focus:bg-zinc-800 transition-all outline-none text-gray-900 dark:text-gray-100"
          />
        </div>
      </div>

      <div className="flex items-center gap-4 relative">
        <button 
          onClick={() => setShowNotifications(!showNotifications)}
          className="relative p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
        >
          <Bell className="w-5 h-5" />
          {lowStockAlerts.length > 0 && (
            <span className="absolute top-1.5 right-2 w-2 h-2 rounded-full bg-rose-500 border-2 border-white dark:border-zinc-900"></span>
          )}
        </button>

        {showNotifications && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowNotifications(false)}></div>
            <div className="absolute top-full right-16 md:right-12 mt-2 w-80 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-2xl shadow-xl z-50 overflow-hidden text-left flex flex-col">
              <div className="bg-gray-50 dark:bg-zinc-800 border-b border-gray-100 dark:border-zinc-800 px-4 py-3 flex justify-between items-center shrink-0">
                <h4 className="font-bold text-gray-800 dark:text-gray-200">Alertes Stock</h4>
                <span className="bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 py-0.5 px-2 rounded-full text-xs font-bold">
                  {lowStockAlerts.length}
                </span>
              </div>
              
              <div className="max-h-64 overflow-y-auto">
                {lowStockAlerts.length === 0 ? (
                  <div className="p-4 text-center text-sm text-gray-500">Aucune alerte à signaler.</div>
                ) : (
                  <ul className="divide-y divide-gray-100 dark:divide-zinc-800">
                    {lowStockAlerts.map(alert => (
                      <li key={alert.id} className="p-4 hover:bg-gray-50 dark:hover:bg-zinc-800/50 transition-colors">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 p-1.5 bg-rose-50 dark:bg-rose-500/10 text-rose-500 rounded-lg shrink-0">
                            <AlertTriangle className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">{alert.name}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Stock critique : {alert.quantity} unité(s) restante(s)</p>
                            <button 
                              onClick={() => { setShowNotifications(false); navigate('/inventory'); }}
                              className="mt-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
                            >
                              Réapprovisionner
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              
              {notificationPermission !== 'granted' && 'Notification' in window && (
                <div className="bg-gray-50 dark:bg-zinc-800/50 border-t border-gray-100 dark:border-zinc-800 p-3 shrink-0">
                  <button 
                    onClick={requestNotificationPermission}
                    className="w-full text-xs font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-800 py-2 rounded-lg transition-colors shadow-sm"
                  >
                    Activer les notifications système
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        <div className="flex items-center gap-3 hidden md:flex">
          <div className="text-right">
            <p className="text-xs font-bold text-gray-900 dark:text-gray-100">{user?.displayName || "Utilisateur"}</p>
            <p className="text-[10px] text-gray-500 dark:text-gray-400">{user?.email}</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white text-sm font-medium shadow-sm shadow-indigo-500/20">
            {getInitials(user?.displayName || user?.email || null)}
          </div>
        </div>
      </div>
    </header>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#F8FAFC] dark:bg-[#09090B]">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-indigo-500 border-t-transparent"></div>
      </div>
    );
  }

  if (!user) {
    const handleLogin = async () => {
      if (isSigningIn) return;
      setIsSigningIn(true);
      setLoginError(null);
      try {
        await loginWithGoogle();
      } catch (err: any) {
        console.error("Login error:", err);
        if (err.code === 'auth/popup-blocked') {
          setLoginError("Le popup a été bloqué par votre navigateur. Autorisez-les ou ouvrez l'application dans un nouvel onglet.");
        } else if (err.code === 'auth/cancelled-popup-request') {
          setLoginError("Une demande de connexion est déjà en cours. Veuillez patienter.");
        } else if (err.code === 'auth/popup-closed-by-user') {
          setLoginError("La fenêtre de connexion a été fermée avant la fin.");
        } else {
          setLoginError("Erreur lors de la connexion. Essayez d'ouvrir l'application dans un nouvel onglet.");
        }
      } finally {
        setIsSigningIn(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] flex flex-col items-center justify-center p-4">
        <div className="bg-white dark:bg-zinc-900 rounded-3xl p-8 max-w-sm w-full border border-gray-100 dark:border-zinc-800 shadow-xl text-center">
          <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto mb-6 shadow-lg shadow-indigo-500/20">
            <Box className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Stock3D Pro</h1>
          <p className="text-gray-500 dark:text-gray-400 mb-8">Connectez-vous pour accéder à votre inventaire cloud synchronisé.</p>
          
          <button 
            disabled={isSigningIn}
            onClick={handleLogin}
            className={cn(
              "w-full flex items-center justify-center gap-3 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-200 py-3 px-4 rounded-xl hover:bg-gray-50 dark:hover:bg-zinc-700 transition-all font-medium disabled:opacity-50 disabled:cursor-not-allowed",
              isSigningIn && "animate-pulse"
            )}
          >
            {isSigningIn ? (
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-indigo-500 border-t-transparent"></div>
            ) : (
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            )}
            {isSigningIn ? "Connexion..." : "Continuer avec Google"}
          </button>

          {loginError && (
            <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800 rounded-xl text-xs text-red-600 dark:text-red-400">
              {loginError}
              <div className="mt-2 font-bold">
                Astuce : Cliquez sur l'icône de flèche en haut à droite pour ouvrir dans un nouvel onglet.
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-gray-900 dark:text-gray-100 font-sans selection:bg-indigo-500/30">
        <Navigation />
        <main className="md:pl-64 pb-20 md:pb-0 min-h-screen flex flex-col">
          <Topbar />
          <div className="flex-1 p-4 md:p-8 w-full max-w-7xl mx-auto overflow-x-hidden">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/warehouse" element={<Warehouse3DPage />} />
              <Route path="/pos" element={<PosPage />} />
            </Routes>
          </div>
        </main>
      </div>
    </BrowserRouter>
  );
}
