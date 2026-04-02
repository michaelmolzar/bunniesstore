import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthContext';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { updateProfile } from 'firebase/auth';
import { db, handleFirestoreError, OperationType, getUserFriendlyErrorMessage } from '../firebase';
import { User, Mail, Phone, Save } from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'motion/react';

const Profile = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  useEffect(() => {
    const fetchUserData = async () => {
      if (!user) return;
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          setDisplayName(data.displayName || user.displayName || '');
          setEmail(data.email || user.email || '');
          setPhoneNumber(data.phoneNumber || '');
        }
      } catch (error) {
        toast.error(getUserFriendlyErrorMessage(error));
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName,
        email,
        phoneNumber
      });
      
      if (user.displayName !== displayName) {
        await updateProfile(user, { displayName });
      }
      
      toast.success('Profil erfolgreich aktualisiert!');
    } catch (error) {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-2xl mx-auto"
    >
      <div className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-6 md:p-8">
        <h2 className="font-hero text-2xl text-primary mb-6 flex items-center uppercase tracking-wider">
          <User className="w-8 h-8 mr-3 text-accent" />
          Mein Profil
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-bold text-primary uppercase tracking-wider mb-2">
              Name
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <User className="h-5 w-5 text-primary" />
              </div>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="pl-10 w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-sm p-3 font-bold"
                placeholder="DEIN VOR- UND NACHNAME"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-primary uppercase tracking-wider mb-2">
              Kontakt E-Mail
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Mail className="h-5 w-5 text-primary" />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10 w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-sm p-3 font-bold"
                placeholder="DEINE.EMAIL@BEISPIEL.DE"
              />
            </div>
            <p className="mt-2 text-xs font-bold text-gray-800 uppercase tracking-wider">
              Diese E-Mail-Adresse wird für Benachrichtigungen zu deinen Bestellungen verwendet.
            </p>
          </div>

          <div>
            <label className="block text-sm font-bold text-primary uppercase tracking-wider mb-2">
              Telefonnummer (Optional)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Phone className="h-5 w-5 text-primary" />
              </div>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="pl-10 w-full rounded-none border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] focus:border-accent focus:ring-0 sm:text-sm p-3 font-bold"
                placeholder="+43 664 1234567"
              />
            </div>
          </div>

          <div className="pt-6 border-t-4 border-primary">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center px-4 py-4 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-lg font-hero uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
              ) : (
                <>
                  <Save className="w-6 h-6 mr-3" />
                  PROFIL SPEICHERN
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </motion.div>
  );
};

export default Profile;
