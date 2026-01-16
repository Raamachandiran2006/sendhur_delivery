'use server';

import { z } from 'zod';
import { getFirestore, addDoc, serverTimestamp, getDoc, doc, collection, runTransaction, Timestamp } from 'firebase/firestore';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { firebaseConfig } from '@/firebase/config';
import type { CartItemType, OrderType, ChargesType, OfferType } from '@/lib/types';

// A version of CartItemType that is safe to pass to server actions.
// It omits the `createdAt` field which can be a non-serializable Timestamp.
type SerializableCartItem = Omit<CartItemType, 'createdAt'>;

// Server-side Firebase initialization
function getDb() {
  if (!getApps().length) {
    // In a server environment, we can't rely on the automatic SDK configuration.
    // We must explicitly use the config object.
    return getFirestore(initializeApp(firebaseConfig));
  }
  return getFirestore(getApp());
}

const customerSchema = z.object({
  name: z.string().min(2, { message: 'Name must be at least 2 characters.' }),
  phone: z.string().regex(/^[0-9]{10,15}$/, { message: 'Please enter a valid phone number.' }),
  address: z.string().min(10, { message: 'Address must be at least 10 characters.' }),
  landmark: z.string().optional(),
});

type CustomerDetails = z.infer<typeof customerSchema>;

export async function placeOrder(
  customerData: CustomerDetails,
  cartItems: SerializableCartItem[],
  itemsTotalPrice: number
): Promise<{ success: boolean; orderId?: string; error?: string }> {
  
  const validation = customerSchema.safeParse(customerData);
  if (!validation.success) {
    const errorMessages = validation.error.issues.map(issue => issue.message).join(' ');
    return { success: false, error: errorMessages };
  }

  if (!cartItems || cartItems.length === 0) {
    return { success: false, error: 'Cart is empty.' };
  }
  
  const db = getDb();
  
  try {
    const newOrderId = await runTransaction(db, async (transaction) => {
      // 1. Get charges, offer, and counter in one transaction read
      const chargesRef = doc(db, 'settings', 'charges');
      const offerRef = doc(db, 'settings', 'offer');
      const counterRef = doc(db, 'settings', 'orderCounter');
      
      const [chargesSnap, offerSnap, counterSnap] = await Promise.all([
        transaction.get(chargesRef),
        transaction.get(offerRef),
        transaction.get(counterRef)
      ]);

      // --- Handle Charges ---
      let finalParcelCharge = 0;
      let deliveryCharge = 0;
      if (chargesSnap.exists()) {
        const chargesData = chargesSnap.data() as ChargesType;
        deliveryCharge = chargesData.deliveryCharge || 0;

        // Regular parcel charge
        if (chargesData.isParcelChargePerItem) {
            const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
            finalParcelCharge = (chargesData.parcelCharge || 0) * totalQuantity;
        } else {
            finalParcelCharge = chargesData.parcelCharge || 0;
        }
      }

      // Add item-specific extra charges from the cart items themselves
      cartItems.forEach(cartItem => {
        if (cartItem.extraParcelCharge) {
            finalParcelCharge += cartItem.extraParcelCharge * cartItem.quantity;
        }
      });
      
      // --- Handle Offer ---
      let offerDetails = null;
      let calculatedDiscount = 0;
      let preDiscountTotal = itemsTotalPrice + finalParcelCharge + deliveryCharge;
      if (offerSnap.exists()) {
          const offerData = offerSnap.data() as OfferType;
          if (offerData.isActive) {
              if (offerData.type === 'percentage') {
                  calculatedDiscount = (itemsTotalPrice * offerData.value) / 100;
              } else { // fixed
                  calculatedDiscount = offerData.value;
              }
              // Ensure discount doesn't exceed the total price of items
              calculatedDiscount = Math.min(calculatedDiscount, itemsTotalPrice);

              offerDetails = {
                  name: offerData.name,
                  discount: calculatedDiscount,
              };
          }
      }
      
      const totalAmount = preDiscountTotal - calculatedDiscount;

      // --- Handle Counter ---
      const counterData = counterSnap.exists() ? counterSnap.data() : { lastOrderNumber: 0, date: '' };
      const lastOrderNumber = counterData.lastOrderNumber || 0;
      const lastOrderDate = counterData.date || '';

      // Get current date in IST (Asia/Kolkata).
      const now = new Date();
      // A simple way to get 'YYYY-MM-DD' in a specific timezone without external libraries.
      const todayIndiaStr = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now);

      let newOrderNumber;
      if (lastOrderDate === todayIndiaStr) {
        newOrderNumber = lastOrderNumber + 1;
      } else {
        newOrderNumber = 1; // Reset for the new day
      }
      
      // --- Create Order ---
      const order: Omit<OrderType, 'id'> = {
        numericId: newOrderNumber,
        createdAt: Timestamp.now(), // Use Timestamp.now() for server-side consistency
        status: 'PLACED',
        isSeen: false, // New orders are not seen
        items: cartItems.map(({ id, name, price, quantity }) => ({ id, name, price, quantity })),
        customer: validation.data,
        itemsTotalPrice,
        parcelCharge: finalParcelCharge,
        deliveryCharge,
        offer: offerDetails,
        totalAmount,
      };

      // 3. Create a new document reference with an auto-generated ID
      const newOrderRef = doc(collection(db, 'orders'));
      
      // 4. Set the new order document
      transaction.set(newOrderRef, order);
      
      // 5. Update the counter
      transaction.set(counterRef, { lastOrderNumber: newOrderNumber, date: todayIndiaStr }, { merge: true });
      
      return newOrderRef.id;
    });

    return { success: true, orderId: newOrderId };

  } catch (e) {
    console.error('Error placing order in transaction: ', e);
    if (e instanceof Error) {
        return { success: false, error: `Could not place order: ${e.message}` };
    }
    return { success: false, error: 'An unknown error occurred while placing the order.' };
  }
}
