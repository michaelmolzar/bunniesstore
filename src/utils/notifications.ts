import { collection, addDoc } from 'firebase/firestore';
import { db } from '../firebase';

export const createInAppNotification = async (
  userId: string,
  title: string,
  message: string,
  category: 'order' | 'payment' | 'announcement'
) => {
  try {
    await addDoc(collection(db, 'notifications'), {
      userId,
      title,
      message,
      category,
      createdAt: new Date().toISOString(),
      dismissedBy: []
    });
  } catch (error) {
    console.error('Error creating notification:', error);
  }
};

export const sendOrderStatusEmail = async (
  toEmail: string,
  playerName: string,
  jerseyName: string,
  newStatus: string
) => {
  let subject = '';
  let text = '';

  switch (newStatus) {
    case 'paid':
      subject = 'Zahlung erhalten - Floorballbunnies Store';
      text = `Hallo,\n\nwir haben deine Zahlung für das ${jerseyName} (Spieler: ${playerName}) erfolgreich erhalten.\n\nWir werden dich benachrichtigen, sobald die Bestellung beim Lieferanten aufgegeben wurde.\n\nViele Grüße,\nDein Floorballbunnies Team`;
      break;
    case 'ordered':
      subject = 'Trikot bestellt - Floorballbunnies Store';
      text = `Hallo,\n\ngute Nachrichten! Dein ${jerseyName} (Spieler: ${playerName}) wurde bei unserem Lieferanten bestellt.\n\nWir sagen dir Bescheid, sobald es geliefert wurde und abholbereit ist.\n\nViele Grüße,\nDein Floorballbunnies Team`;
      break;
    case 'delivered':
      subject = 'Trikot abholbereit - Floorballbunnies Store';
      text = `Hallo,\n\ndein ${jerseyName} (Spieler: ${playerName}) ist angekommen und abholbereit!\n\nBitte kontaktiere den Vorstand für die Details zur Abholung.\n\nViele Grüße,\nDein Floorballbunnies Team`;
      break;
    default:
      return; // No email for other statuses
  }

  try {
    await addDoc(collection(db, 'mail'), {
      to: toEmail,
      message: {
        subject,
        text,
        html: `<p>${text.replace(/\n/g, '<br/>')}</p>`
      },
      createdAt: new Date().toISOString()
    });
    console.log(`Email notification queued for ${toEmail} (Status: ${newStatus})`);
  } catch (error) {
    console.error('Error queuing email notification:', error);
  }
};
