'use client';

import Image from 'next/image';
import {
  Card,
  CardHeader,
  CardDescription,
  CardFooter,
  CardTitle,
} from '@/components/ui/card';
import { Button } from './ui/button';
import { useCart } from '@/context/CartProvider';
import type { MenuItemType } from '@/lib/types';
import QuantitySelector from './QuantitySelector';
import { PlusCircle, ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MenuItemCardProps {
  item: MenuItemType;
}

export default function MenuItemCard({ item }: MenuItemCardProps) {
  const { addToCart, updateItemQuantity, cartItems } = useCart();

  const cartItem = cartItems.find((cartItem) => cartItem.id === item.id);

  const handleAddToCart = () => {
    addToCart(item, 1);
  };
  
  const isCombo = item.category === 'Combo';

  return (
    <Card className="h-full overflow-hidden transition-all duration-300 hover:shadow-lg flex flex-col">
      <CardHeader className="p-0 flex-grow">
        <div className={cn("relative w-full bg-secondary", isCombo ? "aspect-[4/3]" : "aspect-square")}>
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.name}
              fill
              className={cn(isCombo ? 'object-contain' : 'object-cover')}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <ImageOff className="h-10 w-10 text-muted-foreground" />
            </div>
          )}
        </div>
        <div className="p-2 pb-0 md:p-4">
          <CardTitle className="font-headline text-sm md:text-base">{item.name}</CardTitle>
          <CardDescription className="text-primary font-bold text-sm md:text-base">
            Rs.{item.price.toFixed(2)}
          </CardDescription>
        </div>
      </CardHeader>
      <CardFooter className="p-0">
        {cartItem ? (
          <div className="w-full">
             <div className="flex justify-center py-2">
                <QuantitySelector
                quantity={cartItem.quantity}
                setQuantity={(q) => updateItemQuantity(item.id, q)}
                />
            </div>
          </div>
        ) : (
          <Button
            onClick={handleAddToCart}
            className="w-full rounded-t-none"
            aria-label={`Add ${item.name} to cart`}
            size="sm"
          >
            <PlusCircle className="mr-2 h-4 w-4" /> Add
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
