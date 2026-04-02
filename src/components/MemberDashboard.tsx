import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, addDoc, updateDoc, doc, getDoc, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, getUserFriendlyErrorMessage } from '../firebase';
import { useAuth } from '../AuthContext';
import { useLocation } from 'react-router-dom';
import { ShoppingCart, CheckCircle, Clock, Package, ShoppingBag, X, Trash2 } from 'lucide-react';
import { sendOrderStatusEmail, createInAppNotification } from '../utils/notifications';
import { toast } from 'sonner';
import { motion } from 'motion/react';

interface Jersey {
  id: string;
  name: string;
  price: number;
  sizes: string[];
  imageUrl?: string;
}

interface Order {
  id: string;
  jerseyId: string;
  jerseyName: string;
  size: string;
  playerName?: string;
  playerNumber?: string | number;
  wantsCustomName?: boolean;
  wantsCustomNumber?: boolean;
  teamId?: string;
  teamName?: string;
  basePrice?: number;
  customNamePrice?: number;
  customNumberPrice?: number;
  totalPrice?: number;
  status: 'pending_payment' | 'paid' | 'ordered' | 'delivered';
  trackingNumber?: string;
  createdAt: string;
}

interface ShopSettings {
  customNamePrice: number;
  customNumberPrice: number;
}

interface Team {
  id: string;
  name: string;
  assignedNumbers: (string | number)[];
}

const MemberDashboard = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [jerseys, setJerseys] = useState<Jersey[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Form state
  const [selectedJersey, setSelectedJersey] = useState<string>(location.state?.selectedProductId || '');
  const [size, setSize] = useState<string>('');
  const [wantsCustomName, setWantsCustomName] = useState(false);
  const [wantsCustomNumber, setWantsCustomNumber] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [playerName, setPlayerName] = useState<string>('');
  const [playerNumber, setPlayerNumber] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [orderToPay, setOrderToPay] = useState<Order | null>(null);
  const [shopSettings, setShopSettings] = useState<ShopSettings>({ customNamePrice: 0, customNumberPrice: 0 });
  const [teams, setTeams] = useState<Team[]>([]);

  // Edit order state
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editSize, setEditSize] = useState<string>('');
  const [editWantsCustomName, setEditWantsCustomName] = useState(false);
  const [editWantsCustomNumber, setEditWantsCustomNumber] = useState(false);
  const [editSelectedTeam, setEditSelectedTeam] = useState<string>('');
  const [editPlayerName, setEditPlayerName] = useState<string>('');
  const [editPlayerNumber, setEditPlayerNumber] = useState<string>('');
  const [editSubmitting, setEditSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;

    const fetchSettings = async () => {
      try {
        const settingsDoc = await getDoc(doc(db, 'settings', 'shop'));
        if (settingsDoc.exists()) {
          const data = settingsDoc.data();
          setShopSettings({
            customNamePrice: data.customNamePrice || 0,
            customNumberPrice: data.customNumberPrice || 0
          });
        }
      } catch (error) {
        console.error("Error fetching settings:", error);
      }
    };
    fetchSettings();

    const unsubscribeJerseys = onSnapshot(collection(db, 'jerseys'), (snapshot) => {
      const jerseyData: Jersey[] = [];
      snapshot.forEach((doc) => {
        jerseyData.push({ id: doc.id, ...doc.data() } as Jersey);
      });
      setJerseys(jerseyData);
    }, (error) => {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.LIST, 'jerseys');
    });

    const unsubscribeTeams = onSnapshot(collection(db, 'teams'), (snapshot) => {
      const teamsData: Team[] = [];
      snapshot.forEach((doc) => {
        teamsData.push({ id: doc.id, ...doc.data() } as Team);
      });
      setTeams(teamsData.sort((a, b) => a.name.localeCompare(b.name)));
    }, (error) => {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.LIST, 'teams');
    });

    const q = query(collection(db, 'orders'), where('userId', '==', user.uid));
    const unsubscribeOrders = onSnapshot(q, (snapshot) => {
      const orderData: Order[] = [];
      snapshot.forEach((doc) => {
        orderData.push({ id: doc.id, ...doc.data() } as Order);
      });
      setOrders(orderData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoading(false);
    }, (error) => {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.LIST, 'orders');
    });

    return () => {
      unsubscribeJerseys();
      unsubscribeTeams();
      unsubscribeOrders();
    };
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedJersey || !size) return;
    if (wantsCustomName && !playerName) return;
    if (wantsCustomNumber && !playerNumber) return;
    if (wantsCustomNumber && !selectedTeam) {
      toast.error('Bitte wähle eine Mannschaft aus, um die Nummer zu überprüfen.');
      return;
    }

    if (wantsCustomNumber && selectedTeam) {
      const team = teams.find(t => t.id === selectedTeam);
      if (team) {
        // Check if the number is already assigned
        const isAssigned = team.assignedNumbers.some(n => String(n) === String(playerNumber));
        if (isAssigned) {
          toast.error(`Die Nummer ${playerNumber} ist in der Mannschaft "${team.name}" bereits vergeben.`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const jersey = jerseys.find(j => j.id === selectedJersey);
      if (!jersey) throw new Error('Jersey not found');

      const team = teams.find(t => t.id === selectedTeam);

      const basePrice = jersey.price;
      const customNameCost = wantsCustomName ? shopSettings.customNamePrice : 0;
      const customNumberCost = wantsCustomNumber ? shopSettings.customNumberPrice : 0;
      const totalPrice = basePrice + customNameCost + customNumberCost;

      const newOrder = {
        userId: user.uid,
        userEmail: user.email || '',
        jerseyId: jersey.id,
        jerseyName: jersey.name,
        size,
        wantsCustomName,
        wantsCustomNumber,
        teamId: wantsCustomNumber && team ? team.id : '',
        teamName: wantsCustomNumber && team ? team.name : '',
        playerName: wantsCustomName ? playerName : '',
        playerNumber: wantsCustomNumber ? playerNumber : '',
        basePrice,
        customNamePrice: shopSettings.customNamePrice,
        customNumberPrice: shopSettings.customNumberPrice,
        totalPrice,
        status: 'pending_payment',
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'orders'), newOrder);
      
      await createInAppNotification(
        user.uid,
        'Zahlung erforderlich',
        `Bitte bezahle deine neue Bestellung für ${jersey.name} zeitnah, damit wir sie beim Lieferanten aufgeben können.`,
        'payment'
      );
      
      toast.success('Bestellung erfolgreich hinzugefügt!');
      
      // Reset form
      setSelectedJersey('');
      setSize('');
      setWantsCustomName(false);
      setWantsCustomNumber(false);
      setPlayerName('');
      setPlayerNumber('');
      setSelectedTeam('');
    } catch (error: any) {
      console.error("Error creating order:", error);
      toast.error(getUserFriendlyErrorMessage(error));
      try {
        handleFirestoreError(error, OperationType.CREATE, 'orders');
      } catch (e) {
        // Ignore the thrown error from handleFirestoreError as we already set the state
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditClick = (order: Order) => {
    setEditingOrder(order);
    setEditSize(order.size);
    setEditWantsCustomName(order.wantsCustomName || false);
    setEditWantsCustomNumber(order.wantsCustomNumber || false);
    setEditSelectedTeam(order.teamId || '');
    setEditPlayerName(order.playerName || '');
    setEditPlayerNumber(String(order.playerNumber || ''));
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    if (editWantsCustomName && !editPlayerName) return;
    if (editWantsCustomNumber && !editPlayerNumber) return;
    if (editWantsCustomNumber && !editSelectedTeam) {
      toast.error('Bitte wähle eine Mannschaft aus, um die Nummer zu überprüfen.');
      return;
    }

    if (editWantsCustomNumber && editSelectedTeam) {
      const team = teams.find(t => t.id === editSelectedTeam);
      if (team) {
        const isAssigned = team.assignedNumbers.some(n => String(n) === String(editPlayerNumber));
        const isSameAsBefore = editingOrder.teamId === editSelectedTeam && String(editingOrder.playerNumber) === String(editPlayerNumber);
        if (isAssigned && !isSameAsBefore) {
          toast.error(`Die Nummer ${editPlayerNumber} ist in der Mannschaft "${team.name}" bereits vergeben.`);
          return;
        }
      }
    }

    setEditSubmitting(true);
    try {
      const jersey = jerseys.find(j => j.id === editingOrder.jerseyId);
      if (!jersey) throw new Error('Jersey not found');

      const team = teams.find(t => t.id === editSelectedTeam);

      const basePrice = jersey.price;
      const customNameCost = editWantsCustomName ? shopSettings.customNamePrice : 0;
      const customNumberCost = editWantsCustomNumber ? shopSettings.customNumberPrice : 0;
      const totalPrice = basePrice + customNameCost + customNumberCost;

      await updateDoc(doc(db, 'orders', editingOrder.id), {
        size: editSize,
        wantsCustomName: editWantsCustomName,
        wantsCustomNumber: editWantsCustomNumber,
        teamId: editWantsCustomNumber && team ? team.id : '',
        teamName: editWantsCustomNumber && team ? team.name : '',
        playerName: editWantsCustomName ? editPlayerName : '',
        playerNumber: editWantsCustomNumber ? editPlayerNumber : '',
        basePrice,
        customNamePrice: shopSettings.customNamePrice,
        customNumberPrice: shopSettings.customNumberPrice,
        totalPrice,
      });

      toast.success('Bestellung erfolgreich aktualisiert!');
      setEditingOrder(null);
    } catch (error: any) {
      console.error("Error updating order:", error);
      toast.error(getUserFriendlyErrorMessage(error));
      try {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${editingOrder.id}`);
      } catch (e) {}
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    if (window.confirm('Möchten Sie diese Bestellung wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.')) {
      try {
        await deleteDoc(doc(db, 'orders', order.id));
        toast.success('Bestellung erfolgreich gelöscht!');
      } catch (error: any) {
        console.error("Error deleting order:", error);
        toast.error(getUserFriendlyErrorMessage(error));
        try {
          handleFirestoreError(error, OperationType.DELETE, `orders/${order.id}`);
        } catch (e) {}
      }
    }
  };

  const handlePay = async (order: Order) => {
    setOrderToPay(order);
    setPaymentModalOpen(true);
  };

  const confirmPayment = async () => {
    if (!orderToPay) return;
    try {
      await updateDoc(doc(db, 'orders', orderToPay.id), {
        status: 'paid',
        paidAt: new Date().toISOString()
      });
      
      // Send email notification
      await sendOrderStatusEmail(orderToPay.userEmail, orderToPay.playerName, orderToPay.jerseyName, 'paid');

      await createInAppNotification(
        orderToPay.userId,
        'Zahlung bestätigt',
        `Deine Zahlung für ${orderToPay.jerseyName} ist eingegangen.`,
        'payment'
      );

      toast.success('Zahlung erfolgreich abgeschlossen!');
      setPaymentModalOpen(false);
      setOrderToPay(null);
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderToPay.id}`);
    }
  };

  if (loading) return (
    <div className="flex justify-center items-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  );

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8"
    >
      {/* Order Form Column */}
      <div className="md:col-span-1">
        <div className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-6 sticky top-24">
          <h2 className="font-hero text-2xl text-primary mb-6 flex items-center uppercase tracking-wider">
            <ShoppingCart className="w-6 h-6 mr-2 text-accent" />
            Neue Bestellung
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Produkt auswählen</label>
              <select
                required
                value={selectedJersey}
                onChange={(e) => {
                  setSelectedJersey(e.target.value);
                  setSize(''); // Reset size when jersey changes
                }}
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3"
              >
                <option value="">-- Produkt auswählen --</option>
                {jerseys.map(j => (
                  <option key={j.id} value={j.id}>{j.name} - €{j.price.toFixed(2)}</option>
                ))}
              </select>
            </div>

            {selectedJersey && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                <label className="block text-sm font-medium text-gray-700 mb-1">Größe</label>
                <select
                  required
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3"
                >
                  <option value="">-- Größe auswählen --</option>
                  {jerseys.find(j => j.id === selectedJersey)?.sizes.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </motion.div>
            )}

            <div className="pt-2 border-t border-gray-200">
              <h3 className="text-sm font-medium text-gray-900 mb-3">Zusatzleistungen</h3>
              
              <div className="space-y-4">
                <div className="flex items-start">
                  <div className="flex items-center h-5">
                    <input
                      id="wantsCustomName"
                      type="checkbox"
                      checked={wantsCustomName}
                      onChange={(e) => setWantsCustomName(e.target.checked)}
                      className="focus:ring-primary h-4 w-4 text-primary border-gray-300 rounded"
                    />
                  </div>
                  <div className="ml-3 text-sm">
                    <label htmlFor="wantsCustomName" className="font-medium text-gray-700 cursor-pointer">
                      Wunschname (+€{shopSettings.customNamePrice.toFixed(2)})
                    </label>
                    <p className="text-gray-500">Wird auf den Rücken gedruckt</p>
                  </div>
                </div>

                {wantsCustomName && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="ml-7">
                    <label className="block text-xs font-medium text-gray-700 mb-1">Name eingeben</label>
                    <input
                      type="text"
                      required={wantsCustomName}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                      placeholder="z.B. MÜLLER"
                      className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3 uppercase"
                    />
                  </motion.div>
                )}

                <div className="flex items-start">
                  <div className="flex items-center h-5">
                    <input
                      id="wantsCustomNumber"
                      type="checkbox"
                      checked={wantsCustomNumber}
                      onChange={(e) => setWantsCustomNumber(e.target.checked)}
                      className="focus:ring-primary h-4 w-4 text-primary border-gray-300 rounded"
                    />
                  </div>
                  <div className="ml-3 text-sm">
                    <label htmlFor="wantsCustomNumber" className="font-medium text-gray-700 cursor-pointer">
                      Wunschnummer (+€{shopSettings.customNumberPrice.toFixed(2)})
                    </label>
                  </div>
                </div>

                {wantsCustomNumber && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="ml-7 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Mannschaft auswählen</label>
                      <select
                        required={wantsCustomNumber}
                        value={selectedTeam}
                        onChange={(e) => setSelectedTeam(e.target.value)}
                        className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3"
                      >
                        <option value="">-- Mannschaft wählen --</option>
                        {teams.map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Nummer eingeben (0-99)</label>
                      <input
                        type="number"
                        min="0"
                        max="99"
                        required={wantsCustomNumber}
                        value={playerNumber}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '' || (parseInt(val) >= 0 && parseInt(val) <= 99)) {
                            setPlayerNumber(val);
                          }
                        }}
                        placeholder="z.B. 10"
                        className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3"
                      />
                    </div>
                  </motion.div>
                )}
              </div>
            </div>

            {selectedJersey && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-white p-4 rounded-none mt-4 border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">Grundpreis:</span>
                  <span className="font-medium">€{(jerseys.find(j => j.id === selectedJersey)?.price || 0).toFixed(2)}</span>
                </div>
                {wantsCustomName && (
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Wunschname:</span>
                    <span className="font-medium">+€{shopSettings.customNamePrice.toFixed(2)}</span>
                  </div>
                )}
                {wantsCustomNumber && (
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Wunschnummer:</span>
                    <span className="font-medium">+€{shopSettings.customNumberPrice.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold mt-2 pt-2 border-t border-gray-200">
                  <span>Gesamtpreis:</span>
                  <span className="text-primary">
                    €{((jerseys.find(j => j.id === selectedJersey)?.price || 0) + 
                       (wantsCustomName ? shopSettings.customNamePrice : 0) + 
                       (wantsCustomNumber ? shopSettings.customNumberPrice : 0)).toFixed(2)}
                  </span>
                </div>
              </motion.div>
            )}

            <button
              type="submit"
              disabled={submitting || !selectedJersey}
              className="w-full inline-flex items-center justify-center px-4 py-3 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? 'Wird hinzugefügt...' : 'Zur Bestellung hinzufügen'}
            </button>
          </form>
        </div>
      </div>

      {/* Orders List Column */}
      <div className="md:col-span-2">
        <h2 className="font-hero text-3xl md:text-4xl text-text-primary mb-6">Meine Bestellungen</h2>
        {orders.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-12 text-center flex flex-col items-center justify-center font-bold text-primary"
          >
              <div className="bg-background border-2 border-primary p-4 rounded-none mb-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <ShoppingBag className="w-12 h-12 text-primary" />
              </div>
              <h3 className="text-xl font-hero uppercase tracking-wider mb-2">Keine Bestellungen vorhanden</h3>
              <p className="text-gray-800 max-w-sm">
                Du hast noch keine Bestellungen aufgegeben. Wähle ein Produkt aus dem Katalog, um deine erste Bestellung zu starten.
              </p>
            </motion.div>
        ) : (
          <div className="space-y-4">
            {orders.map((order, index) => (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                key={order.id} 
                className="bg-white rounded-none shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-4 sm:p-6 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6 hover:-translate-y-1 hover:shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] transition-all overflow-hidden"
              >
                <div className="w-full xl:w-auto flex-1 min-w-0">
                  <h3 className="text-xl font-hero text-primary uppercase tracking-wider truncate">{order.jerseyName}</h3>
                  <div className="text-sm text-gray-800 mt-2 space-y-1 font-medium">
                    <p className="flex items-center gap-2"><span className="w-20 font-bold uppercase tracking-wider">Größe:</span> <span className="font-bold bg-background border-2 border-primary px-2 py-0.5 rounded-none text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">{order.size}</span></p>
                    {order.wantsCustomName && <p className="flex items-center gap-2"><span className="w-20 font-bold uppercase tracking-wider">Name:</span> <span className="font-bold truncate">{order.playerName}</span></p>}
                    {order.wantsCustomNumber && <p className="flex items-center gap-2"><span className="w-20 font-bold uppercase tracking-wider">Nummer:</span> <span className="font-bold">{order.playerNumber} {order.teamName ? `(${order.teamName})` : ''}</span></p>}
                    {order.trackingNumber && <p className="flex items-center gap-2"><span className="w-20 font-bold uppercase tracking-wider">Sendung:</span> <span className="font-bold font-mono text-xs bg-highlight border-2 border-primary px-2 py-1 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] truncate max-w-[150px] sm:max-w-none inline-block">{order.trackingNumber}</span></p>}
                    <p className="text-accent font-hero text-lg mt-3 pt-2 border-t-2 border-primary">Gesamt: €{order.totalPrice?.toFixed(2) || '-'}</p>
                  </div>
                </div>
                
                <div className="flex flex-col items-start xl:items-end gap-3 w-full xl:w-auto mt-2 xl:mt-0 flex-shrink-0">
                    <div className="flex items-center flex-wrap gap-2">
                      {order.status === 'pending_payment' && <span className="inline-flex items-center px-3 py-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold bg-highlight text-primary uppercase tracking-wider whitespace-nowrap"><Clock className="w-4 h-4 mr-1.5 flex-shrink-0"/> Zahlung ausstehend</span>}
                      {order.status === 'paid' && <span className="inline-flex items-center px-3 py-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold bg-blue-400 text-white uppercase tracking-wider whitespace-nowrap"><CheckCircle className="w-4 h-4 mr-1.5 flex-shrink-0"/> Bezahlt</span>}
                      {order.status === 'ordered' && <span className="inline-flex items-center px-3 py-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold bg-purple-400 text-white uppercase tracking-wider whitespace-nowrap"><Package className="w-4 h-4 mr-1.5 flex-shrink-0"/> Bestellt</span>}
                      {order.status === 'delivered' && <span className="inline-flex items-center px-3 py-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold bg-green-400 text-white uppercase tracking-wider whitespace-nowrap"><CheckCircle className="w-4 h-4 mr-1.5 flex-shrink-0"/> Abholbereit</span>}
                    </div>
                  
                  {order.status === 'pending_payment' && (
                    <div className="flex flex-wrap justify-start xl:justify-end gap-2 w-full mt-2">
                      <button
                        onClick={() => handleDeleteOrder(order)}
                        className="inline-flex items-center justify-center px-3 py-2 border-2 border-primary bg-white text-accent rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-accent transition-all hover:bg-accent hover:text-white hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none mb-1 mr-1"
                        title="Bestellung löschen"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => handleEditClick(order)}
                        className="inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-white text-primary rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:bg-highlight hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none mb-1 mr-1"
                      >
                        Bearbeiten
                      </button>
                      <button
                        onClick={() => handlePay(order)}
                        className="inline-flex items-center justify-center px-6 py-2 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none mb-1 mr-1"
                      >
                        Jetzt bezahlen
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-none border-4 border-primary shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] max-w-md w-full overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="p-6 border-b-4 border-primary flex justify-between items-center bg-highlight">
              <h2 className="text-2xl font-hero uppercase text-gray-900">Bestellung bearbeiten</h2>
              <button onClick={() => setEditingOrder(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto">
              <form onSubmit={handleUpdateOrder} className="space-y-6">
                <div>
                  <h3 className="font-bold text-gray-900 mb-1">{editingOrder.jerseyName}</h3>
                  <p className="text-sm text-gray-500">Passe deine Bestellung an.</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Größe</label>
                  <select
                    required
                    value={editSize}
                    onChange={(e) => setEditSize(e.target.value)}
                    className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3"
                  >
                    <option value="">-- Größe wählen --</option>
                    {jerseys.find(j => j.id === editingOrder.jerseyId)?.sizes?.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-4 bg-white p-4 rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <div className="flex items-start">
                    <div className="flex items-center h-5">
                      <input
                        id="editWantsCustomName"
                        type="checkbox"
                        checked={editWantsCustomName}
                        onChange={(e) => setEditWantsCustomName(e.target.checked)}
                        className="focus:ring-primary h-4 w-4 text-primary border-gray-300 rounded"
                      />
                    </div>
                    <div className="ml-3 text-sm">
                      <label htmlFor="editWantsCustomName" className="font-medium text-gray-700 cursor-pointer">
                        Wunschname (+€{shopSettings.customNamePrice.toFixed(2)})
                      </label>
                    </div>
                  </div>

                  {editWantsCustomName && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="ml-7">
                      <label className="block text-xs font-medium text-gray-700 mb-1">Name eingeben</label>
                      <input
                        type="text"
                        required={editWantsCustomName}
                        value={editPlayerName}
                        onChange={(e) => setEditPlayerName(e.target.value)}
                        placeholder="z.B. Müller"
                        className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3"
                      />
                    </motion.div>
                  )}

                  <div className="flex items-start">
                    <div className="flex items-center h-5">
                      <input
                        id="editWantsCustomNumber"
                        type="checkbox"
                        checked={editWantsCustomNumber}
                        onChange={(e) => setEditWantsCustomNumber(e.target.checked)}
                        className="focus:ring-primary h-4 w-4 text-primary border-gray-300 rounded"
                      />
                    </div>
                    <div className="ml-3 text-sm">
                      <label htmlFor="editWantsCustomNumber" className="font-medium text-gray-700 cursor-pointer">
                        Wunschnummer (+€{shopSettings.customNumberPrice.toFixed(2)})
                      </label>
                    </div>
                  </div>

                  {editWantsCustomNumber && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="ml-7 space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Mannschaft auswählen</label>
                        <select
                          required={editWantsCustomNumber}
                          value={editSelectedTeam}
                          onChange={(e) => setEditSelectedTeam(e.target.value)}
                          className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3"
                        >
                          <option value="">-- Mannschaft wählen --</option>
                          {teams.map(t => (
                            <option key={t.id} value={t.id}>{t.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Nummer eingeben (0-99)</label>
                        <input
                          type="number"
                          min="0"
                          max="99"
                          required={editWantsCustomNumber}
                          value={editPlayerNumber}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '' || (parseInt(val) >= 0 && parseInt(val) <= 99)) {
                              setEditPlayerNumber(val);
                            }
                          }}
                          placeholder="z.B. 10"
                          className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-3"
                        />
                      </div>
                    </motion.div>
                  )}
                </div>

                <div className="bg-white p-4 rounded-none mt-4 border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  <div className="flex justify-between text-base font-bold">
                    <span>Neuer Gesamtpreis:</span>
                    <span className="text-primary">
                      €{((jerseys.find(j => j.id === editingOrder.jerseyId)?.price || 0) + 
                         (editWantsCustomName ? shopSettings.customNamePrice : 0) + 
                         (editWantsCustomNumber ? shopSettings.customNumberPrice : 0)).toFixed(2)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="w-full inline-flex items-center justify-center px-4 py-3 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {editSubmitting ? 'WIRD AKTUALISIERT...' : 'ÄNDERUNGEN SPEICHERN'}
                </button>
              </form>
            </div>
          </motion.div>
        </div>
      )}

      {/* Payment Modal Mock */}
      {paymentModalOpen && orderToPay && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-none shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] border-4 border-primary max-w-md w-full p-8 relative"
          >
            <h3 className="font-hero text-2xl text-primary mb-2 uppercase tracking-wider">Zahlung abschließen</h3>
            <p className="text-gray-800 mb-6 text-sm font-medium">
              Du bezahlst für <strong className="text-primary">{orderToPay.jerseyName}</strong> (Größe: {orderToPay.size}).
            </p>
            <div className="bg-background p-5 rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] mb-8">
              <p className="text-xs text-primary mb-3 uppercase tracking-wider font-bold">Zusammenfassung</p>
              <div className="flex justify-between items-center font-hero text-2xl text-accent">
                <span>Gesamtbetrag</span>
                <span>€{orderToPay.totalPrice?.toFixed(2) || jerseys.find(j => j.id === orderToPay.jerseyId)?.price.toFixed(2)}</span>
              </div>
            </div>
            <div className="flex gap-4">
              <button
                onClick={() => setPaymentModalOpen(false)}
                className="flex-1 inline-flex items-center justify-center px-4 py-3 border-2 border-primary bg-white text-primary rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:bg-highlight hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Abbrechen
              </button>
              <button
                onClick={confirmPayment}
                className="flex-1 inline-flex items-center justify-center px-4 py-3 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Jetzt bezahlen
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
};

export default MemberDashboard;
