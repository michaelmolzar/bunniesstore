import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, updateDoc, doc, addDoc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, getUserFriendlyErrorMessage } from '../firebase';
import { Download, Plus, Settings, Bell, DollarSign, Image as ImageIcon, Trash2 } from 'lucide-react';
import Papa from 'papaparse';
import { sendOrderStatusEmail, createInAppNotification } from '../utils/notifications';
import { toast } from 'sonner';
import { motion } from 'motion/react';

interface Order {
  id: string;
  userId: string;
  userEmail: string;
  jerseyId: string;
  jerseyName: string;
  size: string;
  playerName?: string;
  playerNumber?: string | number;
  wantsCustomName?: boolean;
  wantsCustomNumber?: boolean;
  basePrice?: number;
  customNamePrice?: number;
  customNumberPrice?: number;
  totalPrice?: number;
  status: 'pending_payment' | 'paid' | 'ordered' | 'delivered';
  trackingNumber?: string;
  createdAt: string;
  paidAt?: string;
}

interface ShopSettings {
  customNamePrice: number;
  customNumberPrice: number;
}

interface Team {
  id: string;
  name: string;
  assignedNumbers: (string | number)[];
  createdAt: string;
}

interface Jersey {
  id: string;
  name: string;
  price: number;
  sizes: string[];
  imageUrl?: string;
  createdAt: string;
}

const AdminDashboard = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [jerseys, setJerseys] = useState<Jersey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showJerseyForm, setShowJerseyForm] = useState(false);
  const [editingJerseyId, setEditingJerseyId] = useState<string | null>(null);
  
  // New Jersey Form State
  const [newJerseyName, setNewJerseyName] = useState('');
  const [newJerseyPrice, setNewJerseyPrice] = useState('');
  const [newJerseySizes, setNewJerseySizes] = useState('S, M, L, XL');
  const [newJerseyImage, setNewJerseyImage] = useState('');

  // Announcement Form State
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState('');

  // Filter State
  const [searchEmail, setSearchEmail] = useState('');
  const [searchJersey, setSearchJersey] = useState('');
  const [searchPlayerName, setSearchPlayerName] = useState('');
  const [filterStatus, setFilterStatus] = useState<Order['status'] | 'all'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortPrice, setSortPrice] = useState<'none' | 'asc' | 'desc'>('none');

  // Shop Settings State
  const [showSettingsForm, setShowSettingsForm] = useState(false);
  const [shopSettings, setShopSettings] = useState<ShopSettings>({ customNamePrice: 0, customNumberPrice: 0 });
  const [settingsLoading, setSettingsLoading] = useState(true);

  // Teams State
  const [teams, setTeams] = useState<Team[]>([]);
  const [showTeamForm, setShowTeamForm] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamNumbers, setNewTeamNumbers] = useState('');

  // Tab State
  const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'teams'>('overview');

  // Bulk Actions State
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<Order['status'] | ''>('');

  useEffect(() => {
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
      } finally {
        setSettingsLoading(false);
      }
    };
    fetchSettings();

    const unsubscribeJerseys = onSnapshot(collection(db, 'jerseys'), (snapshot) => {
      const jerseyData: Jersey[] = [];
      snapshot.forEach((doc) => {
        jerseyData.push({ id: doc.id, ...doc.data() } as Jersey);
      });
      setJerseys(jerseyData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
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

    const unsubscribe = onSnapshot(collection(db, 'orders'), (snapshot) => {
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
      unsubscribe();
      unsubscribeJerseys();
      unsubscribeTeams();
    };
  }, []);

  const getStatusText = (status: string) => {
    switch(status) {
      case 'pending_payment': return 'Zahlung ausstehend';
      case 'paid': return 'Bezahlt';
      case 'ordered': return 'Bestellt';
      case 'delivered': return 'Geliefert';
      default: return status;
    }
  };

  useEffect(() => {
    const updateAuswaertstrikotImages = async () => {
      const newImageUrl = 'https://exesport.de/media/image/product/3213/md/freez-jersey-subli-floorballbunnies-22-rainbow.webp';
      for (const jersey of jerseys) {
        if (jersey.name.toLowerCase().includes('auswärtstrikot') && jersey.imageUrl !== newImageUrl) {
          try {
            await updateDoc(doc(db, 'jerseys', jersey.id), { imageUrl: newImageUrl });
          } catch (error) {
            console.error('Error updating Auswärtstrikot image:', error);
          }
        }
      }
    };
    if (jerseys.length > 0) {
      updateAuswaertstrikotImages();
    }
  }, [jerseys]);

  const updateOrderStatus = async (orderId: string, newStatus: Order['status']) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: newStatus
      });
      
      const order = orders.find(o => o.id === orderId);
      if (order && order.status !== newStatus) {
        await sendOrderStatusEmail(order.userEmail, order.playerName, order.jerseyName, newStatus);
        await createInAppNotification(
          order.userId,
          'Bestellstatus aktualisiert',
          `Der Status deiner Bestellung für ${order.jerseyName} (Spieler: ${order.playerName}) ist jetzt: ${getStatusText(newStatus)}`,
          'order'
        );
      }
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleBulkStatusUpdate = async () => {
    if (!bulkStatus || selectedOrders.length === 0) return;
    
    try {
      await Promise.all(selectedOrders.map(orderId => updateOrderStatus(orderId, bulkStatus as Order['status'])));
      toast.success(`${selectedOrders.length} Bestellungen aktualisiert!`);
      setSelectedOrders([]);
      setBulkStatus('');
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, 'orders');
    }
  };

  const updateTrackingNumber = async (orderId: string, trackingNumber: string) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        trackingNumber
      });
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const updatePlayerNumber = async (orderId: string, playerNumber: string | number) => {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        playerNumber
      });
      toast.success('Spielernummer aktualisiert');
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (window.confirm('Möchten Sie diese Bestellung wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.')) {
      try {
        await deleteDoc(doc(db, 'orders', orderId));
        toast.success('Bestellung erfolgreich gelöscht!');
      } catch (error) {
        toast.error(getUserFriendlyErrorMessage(error));
        handleFirestoreError(error, OperationType.DELETE, `orders/${orderId}`);
      }
    }
  };

  const exportToCSV = () => {
    if (filteredOrders.length === 0) {
      toast.error('Keine Bestellungen zum Exportieren gefunden (bitte Filter prüfen).');
      return;
    }

    const csvData = filteredOrders.map(order => ({
      'Bestell-ID': order.id,
      'Artikelname': order.jerseyName,
      'Größe': order.size,
      'Wunschname': order.wantsCustomName ? order.playerName : '-',
      'Wunschnummer': order.wantsCustomNumber ? order.playerNumber : '-',
      'Mannschaft': order.wantsCustomNumber && order.teamName ? order.teamName : '-',
      'Gesamtpreis (€)': order.totalPrice?.toFixed(2) || '-',
      'Status': getStatusText(order.status),
      'Sendungsnummer': order.trackingNumber || '-',
      'Mitglied E-Mail': order.userEmail,
      'Bestelldatum': new Date(order.createdAt).toLocaleDateString()
    }));

    const csv = Papa.unparse(csvData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `bestellungen_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Ask if they want to mark 'paid' orders as 'ordered'
    const paidOrders = filteredOrders.filter(o => o.status === 'paid');
    if (paidOrders.length > 0) {
      if (window.confirm(`${paidOrders.length} bezahlte Bestellungen wurden exportiert. Möchten Sie diese nun als "Beim Lieferanten bestellt" markieren?`)) {
        paidOrders.forEach(order => {
          updateOrderStatus(order.id, 'ordered');
        });
      }
    }
  };

  const handleAddJersey = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingJerseyId) {
        await updateDoc(doc(db, 'jerseys', editingJerseyId), {
          name: newJerseyName,
          price: parseFloat(newJerseyPrice),
          sizes: newJerseySizes.split(',').map(s => s.trim()),
          ...(newJerseyImage ? { imageUrl: newJerseyImage } : {})
        });
        toast.success('Produkt erfolgreich aktualisiert!');
      } else {
        await addDoc(collection(db, 'jerseys'), {
          name: newJerseyName,
          price: parseFloat(newJerseyPrice),
          sizes: newJerseySizes.split(',').map(s => s.trim()),
          imageUrl: newJerseyImage,
          createdAt: new Date().toISOString()
        });
        toast.success('Produkt erfolgreich hinzugefügt!');
      }
      resetJerseyForm();
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, editingJerseyId ? OperationType.UPDATE : OperationType.CREATE, 'jerseys');
    }
  };

  const resetJerseyForm = () => {
    setNewJerseyName('');
    setNewJerseyPrice('');
    setNewJerseySizes('S, M, L, XL');
    setNewJerseyImage('');
    setEditingJerseyId(null);
    setShowJerseyForm(false);
  };

  const startEditJersey = (jersey: Jersey) => {
    setNewJerseyName(jersey.name);
    setNewJerseyPrice(jersey.price.toString());
    setNewJerseySizes(jersey.sizes.join(', '));
    setNewJerseyImage(''); // Don't load the base64 string into the state to avoid massive memory usage, just keep it empty unless changed
    setEditingJerseyId(jersey.id);
    setShowJerseyForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteJersey = async (jerseyId: string) => {
    if (window.confirm('Möchten Sie dieses Produkt wirklich löschen?')) {
      try {
        await deleteDoc(doc(db, 'jerseys', jerseyId));
        toast.success('Produkt erfolgreich gelöscht!');
      } catch (error) {
        toast.error(getUserFriendlyErrorMessage(error));
        handleFirestoreError(error, OperationType.DELETE, `jerseys/${jerseyId}`);
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, callback: (base64: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        callback(dataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateJerseyImage = async (jerseyId: string, base64Image: string) => {
    try {
      await updateDoc(doc(db, 'jerseys', jerseyId), {
        imageUrl: base64Image
      });
      toast.success('Bild erfolgreich aktualisiert!');
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, `jerseys/${jerseyId}`);
    }
  };

  const handleSeedProducts = async () => {
    const kidsSizes = ['104', '110', '116', '122', '128', '134', '140', '146', '152', '158', '164', '170'];
    const adultSizes = ['S', 'M', 'L', 'XL', 'XXL'];

    const newProducts = [
      { name: 'Hose Erwachsene', price: 25.00, sizes: adultSizes, imageUrl: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&q=80&w=800' },
      { name: 'Heimtrikot Kinder', price: 33.00, sizes: kidsSizes, imageUrl: 'https://exesport.de/media/image/product/2292/md/freez-jersey-subli-floorballbunnies-black-neon-yellow.webp' },
      { name: 'Auswärtstrikot Kinder', price: 33.00, sizes: kidsSizes, imageUrl: 'https://exesport.de/media/image/product/3213/md/freez-jersey-subli-floorballbunnies-22-rainbow.webp' },
      { name: 'Hose Kinder', price: 25.00, sizes: kidsSizes, imageUrl: 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&q=80&w=800' }
    ];

    try {
      for (const product of newProducts) {
        await addDoc(collection(db, 'jerseys'), {
          ...product,
          createdAt: new Date().toISOString()
        });
      }
      toast.success('Standard-Produkte erfolgreich hinzugefügt!');
      setShowJerseyForm(false);
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.CREATE, 'jerseys');
    }
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createInAppNotification('all', announcementTitle, announcementMessage, 'announcement');
      setAnnouncementTitle('');
      setAnnouncementMessage('');
      setShowAnnouncementForm(false);
      toast.success('Ankündigung erfolgreich gesendet!');
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.CREATE, 'notifications');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'settings', 'shop'), shopSettings);
      setShowSettingsForm(false);
      toast.success('Zusatzkosten erfolgreich gespeichert!');
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, 'settings/shop');
    }
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const numbersArray = newTeamNumbers.split(',').map(n => n.trim()).filter(n => n !== '');
      
      if (editingTeamId) {
        await updateDoc(doc(db, 'teams', editingTeamId), {
          name: newTeamName,
          assignedNumbers: numbersArray
        });
        toast.success('Mannschaft aktualisiert!');
      } else {
        await addDoc(collection(db, 'teams'), {
          name: newTeamName,
          assignedNumbers: numbersArray,
          createdAt: new Date().toISOString()
        });
        toast.success('Mannschaft hinzugefügt!');
      }
      
      setNewTeamName('');
      setNewTeamNumbers('');
      setEditingTeamId(null);
      setShowTeamForm(false);
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, editingTeamId ? OperationType.UPDATE : OperationType.CREATE, 'teams');
    }
  };

  const handleDeleteTeam = async (teamId: string) => {
    if (window.confirm('Möchten Sie diese Mannschaft wirklich löschen?')) {
      try {
        await deleteDoc(doc(db, 'teams', teamId));
        toast.success('Mannschaft gelöscht!');
      } catch (error) {
        toast.error(getUserFriendlyErrorMessage(error));
        handleFirestoreError(error, OperationType.DELETE, `teams/${teamId}`);
      }
    }
  };

  const handleEditTeam = (team: Team) => {
    setNewTeamName(team.name);
    setNewTeamNumbers(team.assignedNumbers.join(', '));
    setEditingTeamId(team.id);
    setShowTeamForm(true);
  };

  if (loading || settingsLoading) return (
    <div className="flex justify-center items-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  );

  let filteredOrders = orders.filter(order => {
    const matchEmail = order.userEmail.toLowerCase().includes(searchEmail.toLowerCase());
    const matchJersey = order.jerseyName.toLowerCase().includes(searchJersey.toLowerCase());
    const matchPlayerName = !searchPlayerName || (order.playerName && order.playerName.toLowerCase().includes(searchPlayerName.toLowerCase()));
    const matchStatus = filterStatus === 'all' || order.status === filterStatus;
    
    let matchDate = true;
    if (startDate || endDate) {
      const orderDate = new Date(order.createdAt);
      orderDate.setHours(0, 0, 0, 0);
      
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        if (orderDate < start) matchDate = false;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        if (orderDate > end) matchDate = false;
      }
    }

    return matchEmail && matchJersey && matchPlayerName && matchStatus && matchDate;
  });

  if (sortPrice !== 'none') {
    filteredOrders.sort((a, b) => {
      if (sortPrice === 'asc') {
        return (a.totalPrice || 0) - (b.totalPrice || 0);
      } else {
        return (b.totalPrice || 0) - (a.totalPrice || 0);
      }
    });
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-7xl mx-auto space-y-8"
    >
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-bold text-gray-900">Admin-Dashboard</h1>
        {activeTab === 'overview' && (
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => setShowAnnouncementForm(!showAnnouncementForm)}
              className={`inline-flex items-center px-4 py-2 border-2 rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${showAnnouncementForm ? 'bg-primary text-white border-primary' : 'border-primary text-primary bg-white'}`}
            >
              <Bell className="w-4 h-4 mr-2" />
              Ankündigung
            </button>
            <button
              onClick={() => {
                if (showJerseyForm) {
                  resetJerseyForm();
                } else {
                  setShowJerseyForm(true);
                }
              }}
              className={`inline-flex items-center px-4 py-2 border-2 rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${showJerseyForm ? 'bg-primary text-white border-primary' : 'border-primary text-primary bg-white'}`}
            >
              <Settings className="w-4 h-4 mr-2" />
              Produkte
            </button>
            <button
              onClick={() => setShowSettingsForm(!showSettingsForm)}
              className={`inline-flex items-center px-4 py-2 border-2 rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${showSettingsForm ? 'bg-primary text-white border-primary' : 'border-primary text-primary bg-white'}`}
            >
              <DollarSign className="w-4 h-4 mr-2" />
              Zusatzkosten
            </button>
          </div>
        )}
        {activeTab === 'orders' && (
          <button
            onClick={exportToCSV}
            className="inline-flex items-center px-4 py-2 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            <Download className="w-4 h-4 mr-2" />
            Exportieren (CSV)
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b-4 border-primary mb-8">
        <nav className="-mb-px flex space-x-8" aria-label="Tabs">
          <button
            onClick={() => setActiveTab('overview')}
            className={`${
              activeTab === 'overview'
                ? 'border-accent text-accent'
                : 'border-transparent text-gray-800 hover:text-primary hover:border-gray-300'
            } whitespace-nowrap py-4 px-1 border-b-4 font-hero text-xl uppercase tracking-wider transition-colors`}
          >
            Übersicht & Einstellungen
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`${
              activeTab === 'orders'
                ? 'border-accent text-accent'
                : 'border-transparent text-gray-800 hover:text-primary hover:border-gray-300'
            } whitespace-nowrap py-4 px-1 border-b-4 font-hero text-xl uppercase tracking-wider transition-colors flex items-center`}
          >
            Bestellungen
            <span className="ml-2 bg-highlight border-2 border-primary text-primary py-0.5 px-2.5 rounded-none text-xs font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              {orders.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('teams')}
            className={`${
              activeTab === 'teams'
                ? 'border-accent text-accent'
                : 'border-transparent text-gray-800 hover:text-primary hover:border-gray-300'
            } whitespace-nowrap py-4 px-1 border-b-4 font-hero text-xl uppercase tracking-wider transition-colors flex items-center`}
          >
            Mannschaften & Nummern
            <span className="ml-2 bg-highlight border-2 border-primary text-primary py-0.5 px-2.5 rounded-none text-xs font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              {teams.length}
            </span>
          </button>
        </nav>
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-8">
          {showAnnouncementForm && (
        <div className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-6">
          <h2 className="text-2xl font-hero uppercase text-gray-900 mb-4 flex items-center">
            <Bell className="w-6 h-6 mr-2 text-primary" />
            Neue Ankündigung an alle Mitglieder
          </h2>
          <form onSubmit={handleSendAnnouncement} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Titel</label>
              <input
                type="text"
                required
                value={announcementTitle}
                onChange={(e) => setAnnouncementTitle(e.target.value)}
                placeholder="z.B. Wichtig: Bestellfrist endet bald!"
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nachricht</label>
              <textarea
                required
                rows={3}
                value={announcementMessage}
                onChange={(e) => setAnnouncementMessage(e.target.value)}
                placeholder="Nachrichtentext hier eingeben..."
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              Ankündigung senden
            </button>
          </form>
        </div>
      )}

      {showSettingsForm && (
        <div className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-6">
          <h2 className="text-2xl font-hero uppercase text-gray-900 mb-4 flex items-center">
            <DollarSign className="w-6 h-6 mr-2 text-primary" />
            Zusatzkosten festlegen
          </h2>
          <form onSubmit={handleSaveSettings} className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Preis für Wunschname (€)</label>
              <input
                type="number"
                required
                step="0.01"
                min="0"
                value={shopSettings.customNamePrice}
                onChange={(e) => setShopSettings({ ...shopSettings, customNamePrice: parseFloat(e.target.value) || 0 })}
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
              />
              <p className="mt-1 text-xs text-gray-500">Dieser Preis wird pro Trikot berechnet.</p>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-900 mb-1">Preis für Wunschnummer (€)</label>
              <input
                type="number"
                required
                step="0.01"
                min="0"
                value={shopSettings.customNumberPrice}
                onChange={(e) => setShopSettings({ ...shopSettings, customNumberPrice: parseFloat(e.target.value) || 0 })}
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
              />
              <p className="mt-1 text-xs text-gray-500">Dieser Preis wird pro Trikot berechnet.</p>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                Kosten speichern
              </button>
            </div>
          </form>
        </div>
      )}

      {showJerseyForm && (
        <div className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-2xl font-hero uppercase text-gray-900 flex items-center">
              <Plus className="w-6 h-6 mr-2 text-primary" />
              {editingJerseyId ? 'Produkt bearbeiten' : 'Neues Produkt hinzufügen'}
            </h2>
            {editingJerseyId && (
              <button onClick={resetJerseyForm} className="inline-flex items-center justify-center px-3 py-1.5 border-2 border-primary bg-white text-primary rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:bg-highlight hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none">Abbrechen</button>
            )}
          </div>
          <form onSubmit={handleAddJersey} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end mb-8">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                type="text"
                required
                value={newJerseyName}
                onChange={(e) => setNewJerseyName(e.target.value)}
                placeholder="z.B. Heimtrikot 2026"
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Preis (€)</label>
              <input
                type="number"
                required
                step="0.01"
                min="0"
                value={newJerseyPrice}
                onChange={(e) => setNewJerseyPrice(e.target.value)}
                placeholder="z.B. 45.00"
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Größen (kommagetrennt)</label>
              <input
                type="text"
                required
                value={newJerseySizes}
                onChange={(e) => setNewJerseySizes(e.target.value)}
                className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Bild</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleImageUpload(e, setNewJerseyImage)}
                className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-none file:border-0 file:text-sm file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none h-[42px]"
            >
              {editingJerseyId ? 'Aktualisieren' : 'Produkt speichern'}
            </button>
            <div className="sm:col-span-5 mt-2 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={handleSeedProducts}
                className="w-full inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-white text-primary rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-xs font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:bg-highlight hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none h-[42px]"
              >
                Standard-Produkte (Demo) automatisch hinzufügen
              </button>
            </div>
          </form>

          <h3 className="text-2xl font-hero text-gray-900 mb-4 border-t-4 border-primary pt-6 uppercase">Bestehende Produkte</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {jerseys.map(jersey => (
              <div key={jersey.id} className="bg-white border-4 border-primary rounded-none p-4 flex flex-col shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex justify-between items-start mb-2">
                  <h4 className="font-hero text-xl uppercase text-gray-900">{jersey.name}</h4>
                  <div className="flex gap-2">
                    <button onClick={() => startEditJersey(jersey)} className="inline-flex items-center justify-center p-2 border-2 border-primary bg-white text-primary rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-highlight hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all" title="Bearbeiten">
                      <Settings className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDeleteJersey(jersey.id)} className="inline-flex items-center justify-center p-2 border-2 border-primary bg-white text-accent rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-accent hover:text-white hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all" title="Löschen">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-gray-500 mb-1">Preis: €{jersey.price.toFixed(2)}</p>
                <p className="text-xs text-gray-400 mb-3 truncate">Größen: {jersey.sizes.join(', ')}</p>
                
                <div className="mt-auto">
                  {jersey.imageUrl ? (
                    <div className="mb-2 h-24 bg-gray-100 rounded-none overflow-hidden">
                      <img src={jersey.imageUrl} alt={jersey.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    </div>
                  ) : (
                    <div className="mb-2 h-24 bg-white rounded-none border-4 border-dashed border-primary flex items-center justify-center text-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}
                  <label className="cursor-pointer flex items-center justify-center w-full bg-white border-2 border-primary text-primary px-3 py-1.5 rounded-none text-xs font-bold uppercase tracking-wider hover:bg-highlight transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                    <ImageIcon className="w-3 h-3 mr-2" />
                    Bild ändern
                    <input 
                      type="file" 
                      className="hidden" 
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, (base64) => handleUpdateJerseyImage(jersey.id, base64))}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      </div>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-8">
          <div className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-hero uppercase text-gray-900">Bestellungen filtern</h2>
          <span className="text-sm font-bold border-2 border-primary bg-highlight text-primary py-1 px-3 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            {filteredOrders.length} {filteredOrders.length === 1 ? 'Ergebnis' : 'Ergebnisse'}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Mitglied E-Mail</label>
            <input
              type="text"
              value={searchEmail}
              onChange={(e) => setSearchEmail(e.target.value)}
              placeholder="Nach E-Mail suchen..."
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Produkt-Name</label>
            <input
              type="text"
              value={searchJersey}
              onChange={(e) => setSearchJersey(e.target.value)}
              placeholder="Nach Produkt suchen..."
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Spielername</label>
            <input
              type="text"
              value={searchPlayerName}
              onChange={(e) => setSearchPlayerName(e.target.value)}
              placeholder="Nach Spielername suchen..."
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as Order['status'] | 'all')}
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
            >
              <option value="all">Alle Status</option>
              <option value="pending_payment">Zahlung ausstehend</option>
              <option value="paid">Bezahlt</option>
              <option value="ordered">Bestellt</option>
              <option value="delivered">Geliefert</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Zeitraum (Von)</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Zeitraum (Bis)</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-xs font-medium text-gray-700 mb-1">Sortierung Preis</label>
            <select
              value={sortPrice}
              onChange={(e) => setSortPrice(e.target.value as 'none' | 'asc' | 'desc')}
              className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
            >
              <option value="none">Standard (Datum absteigend)</option>
              <option value="asc">Aufsteigend (Günstigste zuerst)</option>
              <option value="desc">Absteigend (Teuerste zuerst)</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-none border-4 border-primary shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
        {selectedOrders.length > 0 && (
          <div className="bg-primary/5 border-b-4 border-primary p-4 flex items-center justify-between">
            <span className="text-sm font-bold text-primary uppercase">
              {selectedOrders.length} {selectedOrders.length === 1 ? 'Bestellung' : 'Bestellungen'} ausgewählt
            </span>
            <div className="flex items-center space-x-2">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as Order['status'] | '')}
                className="rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-sm p-2 bg-white font-bold uppercase tracking-wider"
              >
                <option value="">Status wählen...</option>
                <option value="pending_payment">Zahlung ausstehend</option>
                <option value="paid">Bezahlt</option>
                <option value="ordered">Bestellt</option>
                <option value="delivered">Geliefert</option>
              </select>
              <button
                onClick={handleBulkStatusUpdate}
                disabled={!bulkStatus}
                className="inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed h-[42px]"
              >
                Status ändern
              </button>
            </div>
          </div>
        )}
        <div className="overflow-x-auto border-4 border-primary shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] bg-white">
          <table className="min-w-full divide-y-4 divide-primary">
            <thead className="bg-primary text-white">
              <tr>
                <th scope="col" className="px-6 py-4 text-left font-hero text-lg uppercase tracking-wider w-10 border-r-4 border-primary">
                  <input
                    type="checkbox"
                    className="rounded-none border-2 border-primary text-primary focus:ring-0 focus:ring-offset-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                    checked={filteredOrders.length > 0 && selectedOrders.length === filteredOrders.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedOrders(filteredOrders.map(o => o.id));
                      } else {
                        setSelectedOrders([]);
                      }
                    }}
                  />
                </th>
                <th scope="col" className="px-6 py-4 text-left font-hero text-lg uppercase tracking-wider border-r-4 border-primary">Mitglied</th>
                <th scope="col" className="px-6 py-4 text-left font-hero text-lg uppercase tracking-wider border-r-4 border-primary">Produkt</th>
                <th scope="col" className="px-6 py-4 text-left font-hero text-lg uppercase tracking-wider border-r-4 border-primary">Details</th>
                <th scope="col" className="px-6 py-4 text-left font-hero text-lg uppercase tracking-wider border-r-4 border-primary">Status</th>
                <th scope="col" className="px-6 py-4 text-left font-hero text-lg uppercase tracking-wider">Aktionen</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y-4 divide-primary">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center text-gray-500">
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex flex-col items-center justify-center space-y-3"
                    >
                      <div className="bg-highlight border-2 border-primary p-4 rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                        </svg>
                      </div>
                      <p className="text-lg font-medium text-gray-900">Keine Bestellungen gefunden</p>
                      <p className="text-sm text-gray-500 max-w-sm mx-auto">
                        Es gibt keine Bestellungen, die den aktuellen Filterkriterien entsprechen.
                      </p>
                    </motion.div>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order, index) => (
                  <motion.tr 
                    key={order.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className={`${selectedOrders.includes(order.id) ? 'bg-highlight/20' : ''} hover:bg-highlight/10 transition-colors`}
                  >
                    <td className="px-6 py-4 whitespace-nowrap border-r-4 border-primary">
                      <input
                        type="checkbox"
                        className="rounded-none border-2 border-primary text-primary focus:ring-0 focus:ring-offset-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                        checked={selectedOrders.includes(order.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedOrders([...selectedOrders, order.id]);
                          } else {
                            setSelectedOrders(selectedOrders.filter(id => id !== order.id));
                          }
                        }}
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-r-4 border-primary">
                      <div className="text-sm font-bold text-gray-900">{order.userEmail}</div>
                      <div className="text-xs text-gray-500">{new Date(order.createdAt).toLocaleDateString()}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-r-4 border-primary">
                      <div className="text-sm font-bold text-gray-900">{order.jerseyName}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-r-4 border-primary">
                      <div className="text-sm text-gray-900">
                        Größe: <span className="font-bold">{order.size}</span><br/>
                        {order.wantsCustomName && (
                          <>Name: <span className="font-bold">{order.playerName}</span><br/></>
                        )}
                        {order.wantsCustomNumber && (
                          <div className="flex items-center gap-2 mt-1 mb-1">
                            <span className="text-sm">Nummer:</span>
                            <input
                              type="number"
                              min="0"
                              max="99"
                              defaultValue={order.playerNumber || ''}
                              onBlur={(e) => {
                                const val = e.target.value;
                                if (val !== String(order.playerNumber || '')) {
                                  if (val === '' || (parseInt(val) >= 0 && parseInt(val) <= 99)) {
                                    updatePlayerNumber(order.id, val);
                                  } else {
                                    e.target.value = String(order.playerNumber || '');
                                    toast.error('Nummer muss zwischen 0 und 99 liegen');
                                  }
                                }
                              }}
                              className="w-16 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-xs p-1 font-bold"
                            />
                            {order.teamName && (
                              <span className="text-xs text-gray-500 ml-1">({order.teamName})</span>
                            )}
                          </div>
                        )}
                        <span className="text-primary font-medium mt-1 inline-block">
                          Gesamt: €{order.totalPrice?.toFixed(2) || '-'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap border-r-4 border-primary">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                        order.status === 'pending_payment' ? 'bg-yellow-100 text-yellow-800' :
                        order.status === 'paid' ? 'bg-blue-100 text-blue-800' :
                        order.status === 'ordered' ? 'bg-purple-100 text-purple-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {order.status === 'pending_payment' ? 'Zahlung ausstehend' :
                         order.status === 'paid' ? 'Bezahlt' :
                         order.status === 'ordered' ? 'Bestellt' :
                         'Geliefert'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center gap-2">
                          <select
                            value={order.status}
                            onChange={(e) => updateOrderStatus(order.id, e.target.value as Order['status'])}
                            className="flex-1 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-xs p-1 font-bold uppercase tracking-wider"
                          >
                            <option value="pending_payment">Zahlung ausstehend</option>
                            <option value="paid">Bezahlt</option>
                            <option value="ordered">Bestellt</option>
                            <option value="delivered">Geliefert</option>
                          </select>
                          <button
                            onClick={() => handleDeleteOrder(order.id)}
                            className="inline-flex items-center justify-center p-1.5 border-2 border-primary bg-white text-accent rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-accent hover:text-white hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                            title="Bestellung löschen"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        
                        {(order.status === 'ordered' || order.status === 'delivered') && (
                          <div className="mt-1">
                            <label className="block text-xs text-gray-500 mb-1">Sendungsnummer:</label>
                            <input
                              type="text"
                              placeholder="z.B. DHL123..."
                              defaultValue={order.trackingNumber || ''}
                              onBlur={(e) => {
                                if (e.target.value !== (order.trackingNumber || '')) {
                                  updateTrackingNumber(order.id, e.target.value);
                                }
                              }}
                              className="w-full rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-xs p-1 font-bold"
                            />
                          </div>
                        )}
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      )}
      {activeTab === 'teams' && (
        <div className="space-y-8">
          <div className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-6">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-hero uppercase text-gray-900">Mannschaften verwalten</h2>
              <button
                onClick={() => {
                  setEditingTeamId(null);
                  setNewTeamName('');
                  setNewTeamNumbers('');
                  setShowTeamForm(!showTeamForm);
                }}
                className="inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                <Plus className="w-4 h-4 mr-2" />
                Neue Mannschaft
              </button>
            </div>

            {showTeamForm && (
              <form onSubmit={handleAddTeam} className="mb-8 bg-white p-6 rounded-none border-4 border-primary shadow-[8px_8px_0px_0px_rgba(0,0,0,1)]">
                <h3 className="text-2xl font-hero text-gray-900 mb-4 uppercase">
                  {editingTeamId ? 'Mannschaft bearbeiten' : 'Neue Mannschaft hinzufügen'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Name der Mannschaft</label>
                    <input
                      type="text"
                      required
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      placeholder="z.B. Herren 1"
                      className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Vergebene Nummern (kommagetrennt)</label>
                    <input
                      type="text"
                      required
                      value={newTeamNumbers}
                      onChange={(e) => setNewTeamNumbers(e.target.value)}
                      placeholder="z.B. 1, 7, 10, 99"
                      className="w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] focus:border-primary focus:ring-primary sm:text-sm p-2"
                    />
                  </div>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowTeamForm(false)}
                    className="inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-white text-primary rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:bg-highlight hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center px-4 py-2 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-sm font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    {editingTeamId ? 'Speichern' : 'Hinzufügen'}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto border-4 border-primary shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] bg-white">
              <table className="min-w-full divide-y-4 divide-primary">
                <thead className="bg-primary text-white">
                  <tr>
                    <th className="px-6 py-4 text-left font-hero text-lg uppercase tracking-wider border-r-4 border-primary">Name</th>
                    <th className="px-6 py-4 text-left font-hero text-lg uppercase tracking-wider border-r-4 border-primary">Vergebene Nummern</th>
                    <th className="px-6 py-4 text-right font-hero text-lg uppercase tracking-wider">Aktionen</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y-4 divide-primary">
                  {teams.map((team) => (
                    <tr key={team.id} className="hover:bg-highlight/20 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900 border-r-4 border-primary">
                        {team.name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500 font-bold border-r-4 border-primary">
                        <div className="flex flex-wrap gap-1">
                          {team.assignedNumbers.map((num, idx) => (
                            <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded-none border-2 border-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] text-xs font-bold uppercase tracking-wider bg-highlight text-primary">
                              {num}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => handleEditTeam(team)}
                            className="inline-flex items-center justify-center p-1.5 border-2 border-primary bg-white text-primary rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-highlight hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                            title="Bearbeiten"
                          >
                            <Settings className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteTeam(team.id)}
                            className="inline-flex items-center justify-center p-1.5 border-2 border-primary bg-white text-accent rounded-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:bg-accent hover:text-white hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                            title="Löschen"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {teams.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-6 py-4 text-center text-sm text-gray-500">
                        Keine Mannschaften gefunden.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </motion.div>
  );
};

export default AdminDashboard;
