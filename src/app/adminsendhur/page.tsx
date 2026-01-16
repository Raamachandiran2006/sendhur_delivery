'use client';

import { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  doc,
  updateDoc,
  FirestoreError,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { OrderType, OrderStatus } from '@/lib/types';
import { useFirestore } from '@/firebase';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Loader2, Tag, Copy, Printer } from 'lucide-react';
import { useAdmin } from '@/context/AdminProvider';
import ElapsedTimeTimer from '@/components/ElapsedTimeTimer';
import PrintableBill from '@/components/PrintableBill';

export default function AdminSendhurPage() {
  const [orders, setOrders] = useState<OrderType[]>([]);
  const [loading, setLoading] = useState(true);
  const [orderToPrint, setOrderToPrint] = useState<OrderType | null>(null);
  const { toast } = useToast();
  const db = useFirestore();
  const { stopRingtone, playRingtone, hasUnseenOrder } = useAdmin();

  useEffect(() => {
    if (!db) return;
    const q = query(
      collection(db, 'orders'),
      where('status', 'in', ['PLACED', 'CONFIRMED', 'OUT_FOR_DELIVERY']),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const ordersData: OrderType[] = [];
        let newUnseenOrder = false;
        querySnapshot.forEach((doc) => {
          const order = { id: doc.id, ...(doc.data() as Omit<OrderType, 'id'>) };
          if (order.status === 'PLACED' && !order.isSeen) {
            newUnseenOrder = true;
          }
          ordersData.push(order);
        });

        setOrders(ordersData);
        if (newUnseenOrder) {
            playRingtone();
        }
        setLoading(false);
      },
      (error: FirestoreError) => {
        console.error('Error fetching orders: ', error);
        toast({
          variant: 'destructive',
          title: 'Error fetching orders',
          description: 'Could not load orders from the database.',
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [toast, db, playRingtone]);
  
  const handleMarkAllAsSeen = async () => {
    if (!db) return;
    
    stopRingtone(); // Stop the sound immediately

    const unseenOrders = orders.filter(o => o.status === 'PLACED' && !o.isSeen);
    if (unseenOrders.length === 0) return;
    
    const batch = writeBatch(db);
    unseenOrders.forEach(order => {
        const orderRef = doc(db, 'orders', order.id);
        batch.update(orderRef, { isSeen: true });
    });

    try {
        await batch.commit();
    } catch (error) {
        console.error('Error marking orders as seen: ', error);
        toast({
            variant: 'destructive',
            title: 'Error',
            description: 'Could not update all new orders.',
        });
    }
  };

  const handleStatusChange = async (
    orderId: string,
    newStatus: OrderStatus
  ) => {
    if (!db) return;
    const orderRef = doc(db, 'orders', orderId);
    try {
      await updateDoc(orderRef, { status: newStatus });
      toast({
        title: 'Order Status Updated',
        description: `Order #${orderId} is now ${newStatus}.`,
      });
    } catch (error) {
      console.error('Error updating status: ', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not update order status.',
      });
    }
  };
  
  const handleCopyPaymentLink = (order: OrderType) => {
    const upiId = 'sendhurjuiceandsnacks@okaxis';
    const payeeName = 'Sendhur Juice and Snacks';
    const amount = order.totalAmount.toFixed(2);
    
    const upiUrl = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(payeeName)}&am=${amount}&cu=INR&tn=Order%20%23${order.numericId}`;
    
    const messageToCopy = `Hi! Please complete the payment of Rs.${amount} for your order (#${order.numericId}) from Sendhur Juice and Snacks.\n\nPayment Link:\n${upiUrl}`;

    navigator.clipboard.writeText(messageToCopy).then(() => {
        toast({
            title: 'Payment Message Copied!',
            description: 'The payment message has been copied to your clipboard.',
        });
    }).catch(err => {
        console.error('Failed to copy text: ', err);
        toast({
            variant: 'destructive',
            title: 'Copy Failed',
            description: 'Could not copy the payment message. Please try again.',
        });
    });
  };

  const handlePrint = (order: OrderType) => {
    setOrderToPrint(order);
    setTimeout(() => {
      window.print();
      setOrderToPrint(null);
    }, 100);
  };

  const getStatusBadgeVariant = (status: OrderStatus) => {
    switch (status) {
      case 'CANCELLED':
        return 'destructive';
      case 'DELIVERED':
        return 'secondary';
      case 'CONFIRMED':
      case 'OUT_FOR_DELIVERY':
        return 'default';
      default:
        return 'outline';
    }
  };

  const getCardBorderClass = (status: OrderStatus) => {
    switch (status) {
        case 'CONFIRMED':
        case 'OUT_FOR_DELIVERY':
            return 'border-yellow-500';
        case 'CANCELLED':
            return 'border-red-500';
        case 'DELIVERED':
            return 'border-green-500';
        default:
            return '';
    }
  }

  const renderActionButtons = (order: OrderType) => {    
    switch (order.status) {
      case 'PLACED':
        return (
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => handleStatusChange(order.id, 'CONFIRMED')}>Accept</Button>
            <Button className="flex-1" variant="destructive" onClick={() => handleStatusChange(order.id, 'CANCELLED')}>Reject</Button>
          </div>
        );
      case 'CONFIRMED':
        return (
          <div className="flex flex-col sm:flex-row gap-2">
              <Button className="flex-1" onClick={() => handleStatusChange(order.id, 'OUT_FOR_DELIVERY')}>
                Ready for Delivery
              </Button>
              <Button variant="secondary" className="flex-1" onClick={() => handleCopyPaymentLink(order)}>
                  <Copy className="mr-2 h-4 w-4" />
                  Copy Payment Message
              </Button>
          </div>
        );
      case 'OUT_FOR_DELIVERY':
      case 'DELIVERED':
      case 'CANCELLED':
      default:
        return null;
    }
  };

  return (
    <>
      <div className="printable-area">
        {orderToPrint && <PrintableBill order={orderToPrint} />}
      </div>
      <div className="page-content">
        <div className="container mx-auto py-8">
          <div className="flex justify-between items-center mb-6">
            <h1 className="text-3xl font-bold">Live Orders</h1>
            {hasUnseenOrder && (
              <Button onClick={handleMarkAllAsSeen} size="lg">
                Mark All as Seen
              </Button>
            )}
          </div>

          {loading ? (
            <div className="flex justify-center items-center h-48">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : orders.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <p>No new orders at the moment.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {orders.map((order) => (
                <Card key={order.id} className={cn("flex flex-col border-2", getCardBorderClass(order.status), (order.status === 'PLACED' && !order.isSeen) && 'animate-pulse border-primary')}>
                  <CardHeader>
                    <CardTitle className="flex justify-between items-start">
                      <span>Order #{order.numericId}</span>
                      <div className="text-right">
                        <Badge
                          variant={getStatusBadgeVariant(order.status)}
                          className="mb-1"
                        >
                          {order.status}
                        </Badge>
                        {order.createdAt && <ElapsedTimeTimer startTime={order.createdAt} />}
                      </div>
                    </CardTitle>
                    <CardDescription>
                      {order.createdAt?.toDate &&
                        format(order.createdAt.toDate(), 'PPpp')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-grow">
                    <div>
                      <h4 className="font-semibold">Customer Details</h4>
                      <p>
                        <strong>Name:</strong> {order.customer.name}
                      </p>
                      <p>
                        <strong>Phone:</strong> {order.customer.phone}
                      </p>
                      <p>
                        <strong>Address:</strong> {order.customer.address}
                      </p>
                      {order.customer.landmark && (
                        <p>
                          <strong>Landmark:</strong> {order.customer.landmark}
                        </p>
                      )}
                    </div>
                    <Separator className="my-4" />
                    <div>
                      <h4 className="font-semibold">Order Items</h4>
                      <ul className="space-y-2 mt-2">
                        {order.items.map((item) => (
                          <li key={item.id} className="flex justify-between">
                            <span>
                              {item.name} x {item.quantity}
                            </span>
                            <span>Rs.{(item.price * item.quantity).toFixed(2)}</span>
                          </li>
                        ))}
                      </ul>
                      <Separator className="my-2" />
                       <div className="flex justify-between text-sm">
                            <span>Items Total</span>
                            <span>Rs.{order.itemsTotalPrice.toFixed(2)}</span>
                       </div>
                       <div className="flex justify-between text-sm">
                            <span>Parcel Charge</span>
                            <span>Rs.{order.parcelCharge.toFixed(2)}</span>
                       </div>
                        <div className="flex justify-between text-sm">
                            <span>Delivery Charge</span>
                            <span>Rs.{order.deliveryCharge.toFixed(2)}</span>
                       </div>
                        {order.offer && (
                            <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
                                <span className="flex items-center gap-1">
                                    <Tag className="h-4 w-4" />
                                    {order.offer.name}
                                </span>
                                <span>-Rs.{order.offer.discount.toFixed(2)}</span>
                            </div>
                        )}
                    </div>
                    <Separator className="my-4" />
                    <div className="text-right font-bold text-lg">
                      <p>Grand Total: Rs.{order.totalAmount.toFixed(2)}</p>
                    </div>
                  </CardContent>
                  <CardFooter className="flex-col items-stretch gap-4">
                    {renderActionButtons(order)}
                    <Button variant="outline" onClick={() => handlePrint(order)}>
                      <Printer className="mr-2 h-4 w-4" />
                      Print
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
