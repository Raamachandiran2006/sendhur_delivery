'use client';

import { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  query,
  orderBy,
  FirestoreError,
  where,
} from 'firebase/firestore';
import type { OrderType, OrderStatus } from '@/lib/types';
import { useFirestore } from '@/firebase';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Loader2, Tag } from 'lucide-react';

export default function AdminPastOrdersPage() {
  const [orders, setOrders] = useState<OrderType[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const db = useFirestore();

  useEffect(() => {
    if (!db) return;
    const q = query(
        collection(db, 'orders'),
        where('status', 'in', ['DELIVERED', 'CANCELLED']),
        orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const ordersData: OrderType[] = [];
        querySnapshot.forEach((doc) => {
          ordersData.push({ id: doc.id, ...(doc.data() as Omit<OrderType, 'id'>) });
        });
        setOrders(ordersData);
        setLoading(false);
      },
      (error: FirestoreError) => {
        console.error('Error fetching past orders: ', error);
        toast({
          variant: 'destructive',
          title: 'Error fetching past orders',
          description: 'Could not load past orders from the database.',
        });
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [toast, db]);

  const getStatusBadgeVariant = (status: OrderStatus) => {
    switch (status) {
      case 'CANCELLED':
        return 'destructive';
      case 'DELIVERED':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getCardBorderClass = (status: OrderStatus) => {
    switch (status) {
        case 'CANCELLED':
            return 'border-red-500';
        case 'DELIVERED':
            return 'border-green-500';
        default:
            return '';
    }
  }

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Past Orders</h1>

      {loading ? (
        <div className="flex justify-center items-center h-48">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <p>There are no past orders to display.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {orders.map((order) => (
            <Card key={order.id} className={cn("flex flex-col border-2", getCardBorderClass(order.status))}>
              <CardHeader>
                <CardTitle className="flex justify-between items-start">
                  <span>Order #{order.numericId}</span>
                  <Badge
                    variant={getStatusBadgeVariant(order.status)}
                  >
                    {order.status}
                  </Badge>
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
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
