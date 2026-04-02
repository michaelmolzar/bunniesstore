import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { toast } from 'sonner';
import { LogOut, User, ShieldAlert, Bell, X, Info, Package, CreditCard, ShoppingBag, HelpCircle, Menu } from 'lucide-react';
import { collection, query, where, onSnapshot, updateDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, getUserFriendlyErrorMessage } from '../firebase';

interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'order' | 'payment' | 'announcement';
  createdAt: string;
  dismissedBy: string[];
}

const Navbar = () => {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'notifications'),
      where('userId', 'in', [user.uid, 'all'])
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs: AppNotification[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data() as Omit<AppNotification, 'id'>;
        if (!data.dismissedBy?.includes(user.uid)) {
          notifs.push({ id: doc.id, ...data });
        }
      });
      setNotifications(notifs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }, (error) => {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const dismissNotification = async (notif: AppNotification) => {
    try {
      await updateDoc(doc(db, 'notifications', notif.id), {
        dismissedBy: [...(notif.dismissedBy || []), user.uid]
      });
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${notif.id}`);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (!user) return null;

  return (
    <nav className="bg-white shadow-sm sticky top-0 z-50 border-b-4 border-primary">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-20">
          <div className="flex items-center">
            <Link to="/products" className="flex-shrink-0 flex items-center gap-2 text-primary">
              <img src="https://www.floorballbunnies.at/wp-content/uploads/2024/07/bunnies_wappen_2020-1021x1024.jpg" alt="Floorballbunnies Logo" className="h-12 w-auto" referrerPolicy="no-referrer" />
              <span className="ml-3 font-hero text-2xl text-primary hidden sm:block">
                STORE
              </span>
            </Link>
            <div className="hidden sm:ml-8 sm:flex sm:space-x-8 h-full">
              <Link
                to="/products"
                className="border-transparent text-gray-800 hover:border-accent hover:text-accent inline-flex items-center px-1 pt-1 border-b-4 text-sm font-bold uppercase tracking-wider transition-colors h-full"
              >
                <ShoppingBag className="w-4 h-4 mr-1" />
                Produkte
              </Link>
              <Link
                to="/dashboard"
                className="border-transparent text-gray-800 hover:border-accent hover:text-accent inline-flex items-center px-1 pt-1 border-b-4 text-sm font-bold uppercase tracking-wider transition-colors h-full"
              >
                Neue Bestellung
              </Link>
              <Link
                to="/history"
                className="border-transparent text-gray-800 hover:border-accent hover:text-accent inline-flex items-center px-1 pt-1 border-b-4 text-sm font-bold uppercase tracking-wider transition-colors h-full"
              >
                Bestellhistorie
              </Link>
              <Link
                to="/faq"
                className="border-transparent text-gray-800 hover:border-accent hover:text-accent inline-flex items-center px-1 pt-1 border-b-4 text-sm font-bold uppercase tracking-wider transition-colors h-full"
              >
                <HelpCircle className="w-4 h-4 mr-1" />
                FAQ
              </Link>
              {role === 'admin' && (
                <Link
                  to="/admin"
                  className="border-transparent text-gray-800 hover:border-accent hover:text-accent inline-flex items-center px-1 pt-1 border-b-4 text-sm font-bold uppercase tracking-wider transition-colors h-full"
                >
                  Admin-Dashboard
                </Link>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative inline-flex items-center justify-center p-2 border-2 border-transparent bg-transparent text-primary rounded-none hover:border-primary hover:bg-highlight hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
              >
                <Bell className="h-6 w-6" />
                {notifications.length > 0 && (
                  <span className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-none bg-accent text-[10px] font-bold text-white border-2 border-primary">
                    {notifications.length}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] py-1 z-50 border-2 border-primary max-h-96 overflow-y-auto">
                  <div className="px-4 py-2 border-b-2 border-primary flex justify-between items-center bg-gray-50 sticky top-0 z-10">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-primary">Benachrichtigungen</h3>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="px-4 py-6 text-sm text-gray-500 text-center">
                      Keine neuen Benachrichtigungen
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {notifications.map(notif => (
                        <div key={notif.id} className="px-4 py-3 hover:bg-gray-50 relative group">
                          <div className="flex justify-between items-start">
                            <div className="flex items-start space-x-3">
                              <div className="flex-shrink-0 mt-0.5">
                                {notif.category === 'order' && <Package className="h-4 w-4 text-blue-500" />}
                                {notif.category === 'payment' && <CreditCard className="h-4 w-4 text-yellow-500" />}
                                {notif.category === 'announcement' && <Info className="h-4 w-4 text-purple-500" />}
                              </div>
                              <div className="pr-6">
                                <p className="text-sm font-medium text-gray-900">{notif.title}</p>
                                <p className="text-xs text-gray-500 mt-1">{notif.message}</p>
                                <p className="text-[10px] text-gray-400 mt-1">
                                  {new Date(notif.createdAt).toLocaleDateString()} {new Date(notif.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                </p>
                              </div>
                            </div>
                            <button
                              onClick={() => dismissNotification(notif)}
                              className="absolute right-2 top-2 inline-flex items-center justify-center p-1 border-2 border-primary bg-white text-primary rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-highlight hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all opacity-0 group-hover:opacity-100"
                              title="Ausblenden"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Link to="/profile" className="flex items-center text-sm text-text-primary hover:text-accent transition-colors">
              {role === 'admin' ? <ShieldAlert className="h-4 w-4 mr-2 text-accent" /> : <User className="h-4 w-4 mr-2 text-gray-400" />}
              <span className="hidden sm:inline-block font-medium">{user.displayName || user.email}</span>
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex items-center justify-center p-2 border-2 border-primary bg-white text-primary rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-highlight hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
              title="Abmelden"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="sm:hidden inline-flex items-center justify-center p-2 border-2 border-primary bg-white text-primary rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-highlight hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="sm:hidden border-t-2 border-primary bg-white">
          <div className="pt-2 pb-3 space-y-1">
            <Link
              to="/products"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block pl-3 pr-4 py-2 border-l-4 border-transparent hover:border-accent hover:bg-gray-50 text-base font-bold uppercase tracking-wider text-gray-800 transition-colors"
            >
              <div className="flex items-center">
                <ShoppingBag className="w-4 h-4 mr-2" />
                Produkte
              </div>
            </Link>
            <Link
              to="/dashboard"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block pl-3 pr-4 py-2 border-l-4 border-transparent hover:border-accent hover:bg-gray-50 text-base font-bold uppercase tracking-wider text-gray-800 transition-colors"
            >
              Neue Bestellung
            </Link>
            <Link
              to="/history"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block pl-3 pr-4 py-2 border-l-4 border-transparent hover:border-accent hover:bg-gray-50 text-base font-bold uppercase tracking-wider text-gray-800 transition-colors"
            >
              Bestellhistorie
            </Link>
            <Link
              to="/faq"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block pl-3 pr-4 py-2 border-l-4 border-transparent hover:border-accent hover:bg-gray-50 text-base font-bold uppercase tracking-wider text-gray-800 transition-colors"
            >
              <div className="flex items-center">
                <HelpCircle className="w-4 h-4 mr-2" />
                FAQ
              </div>
            </Link>
            {role === 'admin' && (
              <Link
                to="/admin"
                onClick={() => setIsMobileMenuOpen(false)}
                className="block pl-3 pr-4 py-2 border-l-4 border-transparent hover:border-accent hover:bg-gray-50 text-base font-bold uppercase tracking-wider text-gray-800 transition-colors"
              >
                Admin-Dashboard
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
