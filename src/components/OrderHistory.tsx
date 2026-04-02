import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, getUserFriendlyErrorMessage } from '../firebase';
import { useAuth } from '../AuthContext';
import { Package, Clock, CheckCircle, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

interface Order {
  id: string;
  jerseyName: string;
  size: string;
  playerName?: string;
  playerNumber?: string | number;
  wantsCustomName?: boolean;
  wantsCustomNumber?: boolean;
  totalPrice?: number;
  status: 'pending_payment' | 'paid' | 'ordered' | 'delivered';
  createdAt: string;
}

const OrderHistory = () => {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'orders'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const orderData: Order[] = [];
      snapshot.forEach((doc) => {
        orderData.push({ id: doc.id, ...doc.data() } as Order);
      });
      setOrders(orderData);
      setLoading(false);
    }, (error) => {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.LIST, 'orders');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  const handleDeleteOrder = async (orderId: string) => {
    if (window.confirm('Möchten Sie diese Bestellung wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.')) {
      try {
        await deleteDoc(doc(db, 'orders', orderId));
        toast.success('Bestellung erfolgreich gelöscht!');
      } catch (error: any) {
        console.error("Error deleting order:", error);
        toast.error(getUserFriendlyErrorMessage(error));
        try {
          handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
        } catch (e) {}
      }
    }
  };

  const getStatusComponent = (status: Order['status']) => {
    switch (status) {
      case 'pending_payment':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold bg-highlight text-primary uppercase tracking-wider whitespace-nowrap">
            <Clock className="w-4 h-4 mr-1.5 flex-shrink-0" /> Zahlung ausstehend
          </span>
        );
      case 'paid':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold bg-blue-400 text-white uppercase tracking-wider whitespace-nowrap">
            <CheckCircle className="w-4 h-4 mr-1.5 flex-shrink-0" /> Bezahlt
          </span>
        );
      case 'ordered':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold bg-purple-400 text-white uppercase tracking-wider whitespace-nowrap">
            <Package className="w-4 h-4 mr-1.5 flex-shrink-0" /> Bestellt
          </span>
        );
      case 'delivered':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold bg-green-400 text-white uppercase tracking-wider whitespace-nowrap">
            <CheckCircle className="w-4 h-4 mr-1.5 flex-shrink-0" /> Geliefert
          </span>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return <div className="text-center py-10">Lade Bestellhistorie...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="font-hero text-4xl md:text-5xl text-primary mb-8 border-b-4 border-primary pb-4 inline-block">Meine Bestellhistorie</h1>
      
      {/* Mobile Card Layout (visible only on small screens) */}
      <div className="block md:hidden space-y-4">
        {orders.length === 0 ? (
          <div className="bg-white shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] rounded-none border-4 border-primary p-8 text-center font-bold text-primary uppercase tracking-wider">
            Noch keine Bestellungen vorhanden.
          </div>
        ) : (
          orders.map((order) => (
            <div key={order.id} className="bg-white rounded-none shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-4 flex flex-col gap-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-xl font-hero text-primary uppercase tracking-wider">{order.jerseyName}</h3>
                  <div className="text-sm text-gray-800 mt-1 font-bold">
                    {order.size && <div>GRÖSSE: {order.size}</div>}
                    {order.wantsCustomName && <div>NAME: {order.playerName}</div>}
                    {order.wantsCustomNumber && <div>NUMMER: {order.playerNumber}</div>}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-hero text-accent">€{order.totalPrice?.toFixed(2) || '-'}</div>
                  <div className="text-xs text-gray-500 font-bold mt-1">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
              
              <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t-2 border-primary">
                <div>
                  {getStatusComponent(order.status)}
                </div>
                <div>
                  {order.status === 'pending_payment' && (
                    <button
                      onClick={() => handleDeleteOrder(order.id)}
                      className="inline-flex items-center justify-center p-2 border-2 border-primary bg-white text-accent rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-accent hover:text-white hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                      title="Bestellung löschen"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Table Layout (visible only on medium screens and up) */}
      <div className="hidden md:block bg-white shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] rounded-none border-4 border-primary overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y-4 divide-primary">
            <thead className="bg-background border-b-4 border-primary">
              <tr>
                <th scope="col" className="px-6 py-4 text-left text-sm font-bold text-primary uppercase tracking-wider">Produkt</th>
                <th scope="col" className="px-6 py-4 text-left text-sm font-bold text-primary uppercase tracking-wider">Details</th>
                <th scope="col" className="px-6 py-4 text-left text-sm font-bold text-primary uppercase tracking-wider">Preis</th>
                <th scope="col" className="px-6 py-4 text-left text-sm font-bold text-primary uppercase tracking-wider pr-8">Status</th>
                <th scope="col" className="px-6 py-4 text-left text-sm font-bold text-primary uppercase tracking-wider">Bestelldatum</th>
                <th scope="col" className="px-6 py-4 text-right text-sm font-bold text-primary uppercase tracking-wider pr-8">Aktionen</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y-2 divide-primary">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-primary font-bold uppercase tracking-wider">
                    Noch keine Bestellungen vorhanden.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-background transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-lg font-hero text-primary uppercase tracking-wider">{order.jerseyName}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-800 font-bold">
                        {order.size && <div>GRÖSSE: {order.size}</div>}
                        {order.wantsCustomName && <div>NAME: {order.playerName}</div>}
                        {order.wantsCustomNumber && <div>NUMMER: {order.playerNumber}</div>}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-lg font-hero text-accent">€{order.totalPrice?.toFixed(2) || '-'}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap pr-8">
                      {getStatusComponent(order.status)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-800">
                      {new Date(order.createdAt).toLocaleDateString()} {new Date(order.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium pr-8">
                      {order.status === 'pending_payment' && (
                        <button
                          onClick={() => handleDeleteOrder(order.id)}
                          className="inline-flex items-center justify-center p-2 m-1 border-2 border-primary bg-white text-accent rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-accent hover:text-white hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                          title="Bestellung löschen"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default OrderHistory;
