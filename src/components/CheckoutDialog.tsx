'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Button } from './ui/button';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useCart } from '@/context/CartProvider';
import { placeOrder } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import { useState, useEffect, useMemo } from 'react';
import { Loader2, PartyPopper, Tag } from 'lucide-react';
import type { ChargesType, OfferType } from '@/lib/types';
import { Separator } from './ui/separator';
import { doc, getDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Clock, Info } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

const formSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  phone: z.string().regex(/^[0-9]{10,15}$/, 'Please enter a valid phone number.'),
  address: z.string().min(10, 'Address must be at least 10 characters.'),
  landmark: z.string().optional(),
});

type CheckoutFormValues = z.infer<typeof formSchema>;

const LOCAL_STORAGE_KEY = 'customerDetails';

interface CheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function CheckoutDialog({
  open,
  onOpenChange,
}: CheckoutDialogProps) {
  const { cartItems, totalPrice, totalItems, clearCart, showConfirmation, isShopOpen, deliveryHours } = useCart();
  const { toast } = useToast();
  const db = useFirestore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [charges, setCharges] = useState<ChargesType | null>(null);
  const [offer, setOffer] = useState<OfferType | null>(null);
  const [isFetching, setIsFetching] = useState(true);
  const [showFreeDeliveryAnimation, setShowFreeDeliveryAnimation] = useState(false);

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      phone: '',
      address: '',
      landmark: '',
    },
  });

  const parcelCharge = useMemo(() => {
    if (!charges) return 0;
    
    // Regular parcel charge
    let totalParcelCharge = 0;
    if (charges.isParcelChargePerItem) {
        totalParcelCharge = (charges.parcelCharge || 0) * totalItems;
    } else {
        totalParcelCharge = charges.parcelCharge || 0;
    }
    
    // Extra parcel charge
    if (charges.extraParcelCharge && charges.extraParcelChargeItemIds) {
        cartItems.forEach(cartItem => {
            if (charges.extraParcelChargeItemIds?.includes(cartItem.id)) {
                totalParcelCharge += (charges.extraParcelCharge || 0) * cartItem.quantity;
            }
        });
    }

    return totalParcelCharge;
  }, [charges, totalItems, cartItems]);

  const deliveryCharge = useMemo(() => charges?.deliveryCharge ?? 0, [charges]);
  
  const hasFreeDelivery = deliveryCharge === 0;

  const calculatedDiscount = useMemo(() => {
    if (!offer || !offer.isActive || totalPrice <= 0) return 0;
    
    let discount = 0;
    if (offer.type === 'percentage') {
        discount = (totalPrice * offer.value) / 100;
    } else { // fixed
        discount = offer.value;
    }
    // Ensure discount is not more than the item total
    return Math.min(discount, totalPrice);
  }, [offer, totalPrice]);

  const totalAmount = totalPrice + parcelCharge + deliveryCharge - calculatedDiscount;
  
  const minimumOrderValue = useMemo(() => charges?.minimumOrderValue ?? 0, [charges]);
  const isBelowMinimumOrder = useMemo(() => {
    if (minimumOrderValue > 0) {
      return totalPrice < minimumOrderValue;
    }
    return false;
  }, [totalPrice, minimumOrderValue]);

  useEffect(() => {
    async function fetchSettings() {
      if (open && db) {
        setIsFetching(true);
        try {
          const chargesRef = doc(db, 'settings', 'charges');
          const offerRef = doc(db, 'settings', 'offer');
          
          const [chargesSnap, offerSnap] = await Promise.all([
            getDoc(chargesRef),
            getDoc(offerRef)
          ]);

          if (chargesSnap.exists()) {
            const fetchedCharges = chargesSnap.data() as ChargesType;
            setCharges(fetchedCharges);
            if (fetchedCharges.deliveryCharge === 0) {
              setShowFreeDeliveryAnimation(true);
            }
          }

          if (offerSnap.exists()) {
            setOffer(offerSnap.data() as OfferType);
          }

        } catch (error) {
            console.error("Failed to fetch settings:", error);
            toast({
                variant: "destructive",
                title: "Error",
                description: "Could not fetch order settings."
            });
        } finally {
            setIsFetching(false);
        }
        
        // Load customer details from local storage
        try {
          const savedDetails = localStorage.getItem(LOCAL_STORAGE_KEY);
          if (savedDetails) {
            const parsedDetails = JSON.parse(savedDetails);
            form.reset(parsedDetails);
          }
        } catch (error) {
          console.error('Failed to load customer details from local storage:', error);
        }
      }
    }
    fetchSettings();
  }, [open, db, toast, form]);


  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (showFreeDeliveryAnimation) {
      timer = setTimeout(() => {
        setShowFreeDeliveryAnimation(false);
      }, 3000); // Hide after 3 seconds
    }
    return () => clearTimeout(timer);
  }, [showFreeDeliveryAnimation]);


  const onSubmit = async (values: CheckoutFormValues) => {
    setIsSubmitting(true);
    try {
      // Sanitize cart items before sending to the server action
      const sanitizedCartItems = cartItems.map(item => {
        const { createdAt, ...rest } = item; // eslint-disable-line @typescript-eslint/no-unused-vars
        return rest;
      });

      const result = await placeOrder(values, sanitizedCartItems, totalPrice);

      if (result.success) {
        // Save details to local storage on successful order
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(values));
        } catch (error) {
            console.error("Failed to save customer details to local storage:", error);
        }

        clearCart();
        onOpenChange(false);
        showConfirmation();
        form.reset();
      } else {
        throw new Error(result.error || 'Failed to place order.');
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Uh oh! Something went wrong.',
        description:
          error instanceof Error ? error.message : 'There was a problem with your request.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  const handleDialogChange = (isOpen: boolean) => {
    onOpenChange(isOpen);
    if (!isOpen) {
        setShowFreeDeliveryAnimation(false); // Reset on close
    }
  };


  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Checkout</DialogTitle>
            <DialogDescription>
              Enter your details and confirm your order.
            </DialogDescription>
          </DialogHeader>
          
          {!isShopOpen && deliveryHours && (
            <Alert variant="destructive">
                <Clock className="h-4 w-4" />
                <AlertTitle>Shop Closed</AlertTitle>
                <AlertDescription>
                    We are currently not accepting orders. Delivery is available from {deliveryHours.start} to {deliveryHours.end}.
                </AlertDescription>
            </Alert>
          )}

          {isFetching ? (
             <div className="flex items-center justify-center h-24">
                <Loader2 className="h-6 w-6 animate-spin" />
             </div>
          ): (
            <div className="space-y-1 py-2">
              <AnimatePresence>
                {showFreeDeliveryAnimation && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
                    transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  >
                    <Alert className="bg-green-100/50 dark:bg-green-900/30 border-green-500/50 text-green-700 dark:text-green-300">
                        <PartyPopper className="h-5 w-5 text-primary" />
                        <AlertTitle className="font-bold">Free Delivery Unlocked!</AlertTitle>
                        <AlertDescription>
                            You've earned free delivery on this order.
                        </AlertDescription>
                    </Alert>
                  </motion.div>
                )}
              </AnimatePresence>
              <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Items Total</span>
                  <span>Rs.{totalPrice.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Parcel Charge</span>
                  <span>Rs.{parcelCharge.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Delivery Charge</span>
                  <span>Rs.{deliveryCharge.toFixed(2)}</span>
              </div>
                {calculatedDiscount > 0 && offer && (
                    <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
                        <span className="flex items-center gap-1">
                            <Tag className="h-4 w-4" />
                            {offer.name} {offer.type === 'percentage' && `(${offer.value}%)`}
                        </span>
                        <span>-Rs.{calculatedDiscount.toFixed(2)}</span>
                    </div>
                )}
              <Separator className="my-2" />
              <div className="flex justify-between font-bold text-base pt-1">
                  <span>Grand Total</span>
                  <span>Rs.{totalAmount.toFixed(2)}</span>
              </div>
            </div>
          )}

          {isBelowMinimumOrder && (
            <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>Minimum Order</AlertTitle>
                <AlertDescription>
                    The minimum order value is Rs.{minimumOrderValue.toFixed(2)}. Please add more items to your cart.
                </AlertDescription>
            </Alert>
          )}
          
          <Separator />

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input placeholder="John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mobile Number</FormLabel>
                    <FormControl>
                      <Input placeholder="9876543210" type="tel" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Delivery Address</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="123 Main St, Anytown, USA"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="landmark"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Landmark (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Near the park" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter className="pt-2">
                <Button type="submit" className="w-full" disabled={isSubmitting || isFetching || !isShopOpen || isBelowMinimumOrder}>
                  {isSubmitting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Place Order (Rs.{totalAmount.toFixed(2)})
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
}
