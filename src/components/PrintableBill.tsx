'use client';

import React from 'react';
import type { OrderType } from '@/lib/types';
import { format } from 'date-fns';
import Image from 'next/image';

interface PrintableBillProps {
  order: OrderType;
}

const PrintableBill: React.FC<PrintableBillProps> = ({ order }) => {
  return (
    <div className="bg-white text-black p-6 font-mono text-sm" style={{ width: '302px', margin: 'auto' }}>
        <div className="text-center mb-4">
            <Image src="/logo.png" alt="Sendhur Juice and Snacks Logo" width={80} height={80} className="mx-auto mb-2" />
            <h1 className="font-bold text-xl">Sendhur Juice and Snacks</h1>
            <p>Chinnasalem</p>
            <p>Phone: 9363338636</p>
        </div>

        <div className="grid grid-cols-2 gap-x-4 mb-2 text-xs">
            <div>
                <p><strong>Order #:</strong> {order.numericId}</p>
                <p><strong>Date:</strong> {order.createdAt?.toDate ? format(order.createdAt.toDate(), 'dd/MM/yy hh:mm a') : ''}</p>
            </div>
            <div className="text-right">
                <p><strong>Status:</strong> {order.status}</p>
            </div>
        </div>

        <div className="border-t border-dashed border-black pt-2 mt-2">
            <h2 className="font-bold mb-1 text-xs">Customer:</h2>
            <p className="text-xs"><strong>Name:</strong> {order.customer.name}</p>
            <p className="text-xs"><strong>Phone:</strong> {order.customer.phone}</p>
            <p className="text-xs"><strong>Address:</strong> {order.customer.address}</p>
            {order.customer.landmark && <p className="text-xs"><strong>Landmark:</strong> {order.customer.landmark}</p>}
        </div>

        <table className="w-full text-left my-2 text-xs">
            <thead>
                <tr className="border-y border-dashed border-black">
                    <th className="py-1 font-bold">Item</th>
                    <th className="py-1 text-center font-bold">Qty</th>
                    <th className="py-1 text-right font-bold">Total</th>
                </tr>
            </thead>
            <tbody>
                {order.items.map((item) => (
                    <tr key={item.id} className="border-b border-dashed border-black">
                        <td className="py-1 pr-1">{item.name}</td>
                        <td className="py-1 text-center">{item.quantity}</td>
                        <td className="py-1 text-right">{(item.price * item.quantity).toFixed(2)}</td>
                    </tr>
                ))}
            </tbody>
        </table>
        
        <div className="w-full ml-auto text-right space-y-0.5 text-xs">
            <div className="flex justify-between">
                <span>Items Total:</span>
                <span>{order.itemsTotalPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
                <span>Parcel Charge:</span>
                <span>{order.parcelCharge.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
                <span>Delivery Charge:</span>
                <span>{order.deliveryCharge.toFixed(2)}</span>
            </div>
            {order.offer && (
                 <div className="flex justify-between text-green-600">
                    <span>Discount ({order.offer.name}):</span>
                    <span>-{order.offer.discount.toFixed(2)}</span>
                 </div>
            )}
             <div className="flex justify-between font-bold text-sm border-t border-black pt-1 mt-1">
                <span>Grand Total:</span>
                <span>Rs.{order.totalAmount.toFixed(2)}</span>
            </div>
        </div>

        <div className="text-center mt-4 text-xs">
            <p>--- Thank you for your order! ---</p>
        </div>
    </div>
  );
};

export default PrintableBill;
