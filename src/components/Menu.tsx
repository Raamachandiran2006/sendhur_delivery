'use client';

import { useState, useEffect, useRef } from 'react';
import { collection, onSnapshot, query, orderBy, where, doc, getDoc } from 'firebase/firestore';
import type { MenuItemType, CategoryType, OfferType } from '@/lib/types';
import MenuItemCard from './MenuItemCard';
import { Button } from './ui/button';
import { Separator } from './ui/separator';
import Image from 'next/image';
import { Instagram, MapPin, Phone, Download, Clock } from 'lucide-react';
import { useFirestore } from '@/firebase';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
} from '@/components/ui/carousel';
import { Skeleton } from './ui/skeleton';
import { usePWA } from '@/context/PWAProvider';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardContent } from './ui/card';
import { cn } from '@/lib/utils';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { useCart } from '@/context/CartProvider';
import { AnimatePresence, motion } from 'framer-motion';


export default function Menu() {
  const db = useFirestore();
  const { deliveryHours } = useCart();
  const [menuData, setMenuData] = useState<MenuItemType[]>([]);
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<CategoryType[]>([]);
  const { installPrompt, handleInstallClick } = usePWA();
  const categoryRefs = useRef<{[key: string]: HTMLDivElement | null}>({});
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('menu');
  const [offer, setOffer] = useState<OfferType | null>(null);
  const [adIndex, setAdIndex] = useState(0);

  const adTexts = [
    'Pizza, Burger & Fresh Juice Home Delivery in Chinnasalem',
  ];

  if (offer?.isActive && offer.description) {
    adTexts.push(offer.description);
  }

  useEffect(() => {
    const interval = setInterval(() => {
      setAdIndex((prevIndex) => (prevIndex + 1) % adTexts.length);
    }, 3000);

    return () => clearInterval(interval);
  }, [adTexts.length]);

  const handleCategoryClick = (categoryName: string) => {
    categoryRefs.current[categoryName]?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  useEffect(() => {
    if (!db) return;

    const itemsQuery = query(
      collection(db, 'menu_items'),
      where('isAvailable', '==', true),
      orderBy('createdAt', 'asc')
    );
    const itemsUnsubscribe = onSnapshot(itemsQuery, (snapshot) => {
      const items: MenuItemType[] = [];
      snapshot.forEach((doc) => {
        const item = { id: doc.id, ...(doc.data() as any) };
        if (item.isAvailable) {
          items.push(item);
        }
      });
      setMenuData(items);
      if (categories.length > 0) {
        setLoading(false);
      }
    });

    const categoriesQuery = query(collection(db, 'categories'), orderBy('order'));
    const categoriesUnsubscribe = onSnapshot(categoriesQuery, (snapshot) => {
      const cats: CategoryType[] = [];
      snapshot.forEach((doc) => {
        cats.push({ id: doc.id, ...(doc.data() as any) });
      });
      setCategories(cats);
      if (menuData.length > 0 || snapshot.empty) {
        setLoading(false);
      }
    });

    const offerRef = doc(db, 'settings', 'offer');
    const offerUnsubscribe = onSnapshot(offerRef, (doc) => {
        if(doc.exists()) {
            setOffer(doc.data() as OfferType);
        }
    });


    return () => {
      itemsUnsubscribe();
      categoriesUnsubscribe();
      offerUnsubscribe();
    };
  }, [db, categories.length, menuData.length]);
  
  const menuCategories = categories.filter(c => c.name !== 'Combo');

  const itemsByCategory = menuCategories.map(({ name }) => ({
    category: name,
    items: menuData.filter((item) => item.category === name),
  }));

  const comboItems = menuData.filter(item => item.category === 'Combo');

  return (
    <section className="container pt-0">
        {deliveryHours && (
            <div className="text-center text-xs sm:text-sm text-muted-foreground p-2 bg-secondary/50 rounded-b-lg flex items-center justify-center gap-2">
                <Clock className="h-4 w-4" />
                <span>Delivery available from {deliveryHours.start} to {deliveryHours.end}</span>
            </div>
        )}
      <div className="flex items-center text-left py-2">
        <Image src="/logo.png" alt="Sendhur Juice and Snacks Logo" width={80} height={80} className="mr-4" />
        <div className="flex-grow">
          <h1 className="text-lg font-bold tracking-tight sm:text-xl md:text-2xl font-headline">
              Sendhur Juice and Snacks
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <a href="tel:+919363338636">
            <Button variant="outline" size="icon">
              <Phone className="h-5 w-5" />
              <span className="sr-only">Call</span>
            </Button>
          </a>
          <a href="https://www.instagram.com/sendhur_juice_and_snacks/" target="_blank" rel="noopener noreferrer">
            <Button variant="outline" size="icon">
              <Instagram className="h-5 w-5" />
              <span className="sr-only">Instagram</span>
            </Button>
          </a>
        </div>
      </div>
      <Separator />

      {installPrompt && (
        <div className="py-2">
            <Button onClick={handleInstallClick} className="w-full" variant="outline">
                <Download className="mr-2 h-4 w-4" />
                Install Now
            </Button>
        </div>
      )}

      <div className="relative mt-4 mb-4 text-left rounded-lg bg-gradient-to-b from-primary to-accent text-primary-foreground overflow-hidden h-14 flex items-center justify-center">
        <div className="absolute inset-0 z-0">
            <span className="absolute top-[10%] left-[5%] text-lg sm:text-2xl opacity-20">🍕</span>
            <span className="absolute top-[20%] left-[80%] text-xl sm:text-4xl opacity-20">🍕</span>
            <span className="absolute top-[50%] left-[40%] text-lg sm:text-3xl opacity-20">🍕</span>
            <span className="absolute top-[65%] left-[10%] text-xl sm:text-4xl opacity-20">🍕</span>
            <span className="absolute top-[75%] left-[90%] text-lg sm:text-2xl opacity-20">🍕</span>
            <span className="absolute top-[90%] left-[50%] text-lg sm:text-3xl opacity-20">🍕</span>
            <span className="absolute top-[5%] left-[95%] text-lg sm:text-2xl opacity-20">🍕</span>
        </div>
        <div className="relative z-10 text-base sm:text-xl font-bold tracking-tight font-headline p-2 sm:p-4 text-center w-full">
            <AnimatePresence mode="wait">
                <motion.h2
                    key={adIndex}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.5 }}
                    className="flex items-center justify-center"
                >
                    {adTexts[adIndex]}
                    {adIndex === 0 && <MapPin className="inline-block ml-2 h-5 w-5 sm:h-6 sm:w-6" />}
                </motion.h2>
            </AnimatePresence>
        </div>
      </div>

      <Tabs defaultValue="menu" className="w-full" onValueChange={setActiveTab}>
        <div className="sticky top-0 z-30 bg-background/95 backdrop-blur-sm pt-2 mb-4">
            <TabsList className="grid w-full grid-cols-2 h-10">
                <TabsTrigger value="combo">Combo</TabsTrigger>
                <TabsTrigger value="menu">Menu</TabsTrigger>
            </TabsList>
            {activeTab === 'menu' && (
                <div className="py-2">
                    <ScrollArea className="w-full whitespace-nowrap no-scrollbar">
                        <div className="flex w-max space-x-2">
                        {menuCategories.map((category) => (
                            <Button
                                key={category.id}
                                variant={activeCategory === category.name ? 'default' : 'outline'}
                                onClick={() => handleCategoryClick(category.name)}
                            >
                                {category.name}
                            </Button>
                        ))}
                        </div>
                        <ScrollBar orientation="horizontal" className="hidden" />
                    </ScrollArea>
                </div>
            )}
        </div>

        <TabsContent value="combo">
           {loading ? (
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {Array.from({ length: 2 }).map((_, i) => (
                    <Skeleton key={i} className="h-64 w-full" />
                ))}
             </div>
           ) : comboItems.length > 0 ? (
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {comboItems.map((item) => (
                    <MenuItemCard key={item.id} item={item} />
                ))}
             </div>
           ) : (
            <Card>
                <CardContent className="pt-6">
                    <p className="text-center text-muted-foreground">There are no combos currently available. Please check back later!</p>
                </CardContent>
            </Card>
           )}
        </TabsContent>
        <TabsContent value="menu" className="-mt-4">
            <div className="space-y-12">
                {loading ? (
                Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="space-y-4">
                    <Skeleton className="h-8 w-1/4" />
                    <div className="flex gap-4">
                        {Array.from({ length: 4 }).map((_, j) => (
                        <div key={j} className="space-y-2">
                            <Skeleton className="h-32 w-40" />
                            <Skeleton className="h-4 w-32" />
                            <Skeleton className="h-4 w-16" />
                        </div>
                        ))}
                    </div>
                    </div>
                ))
                ) : (
                itemsByCategory.map(({ category, items }) => (
                    items.length > 0 && (
                    <div key={category} ref={el => categoryRefs.current[category] = el}>
                    <h3 className="text-2xl font-bold tracking-tight sm:text-3xl mb-6 font-headline pt-4">
                        {category}
                    </h3>
                    <Carousel
                        opts={{
                            align: 'start',
                            loop: false,
                            dragFree: true,
                        }}
                        className="w-full"
                    >
                        <CarouselContent>
                        {items.map((item, index) => (
                            <CarouselItem key={index} className="basis-1/2 sm:basis-1/3 md:basis-1/4 lg:basis-1/5">
                            <div className="p-1 h-full">
                                <MenuItemCard item={item} />
                            </div>
                            </CarouselItem>
                        ))}
                        </CarouselContent>
                        <CarouselPrevious className="hidden md:flex" />
                        <CarouselNext className="hidden md:flex" />
                    </Carousel>
                    </div>
                    )
                ))
                )}
            </div>
        </TabsContent>
      </Tabs>
    </section>
  );
}
