'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { collection, doc, getDoc, onSnapshot, query, setDoc, orderBy } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useFirestore } from '@/firebase';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Check, ChevronsUpDown } from 'lucide-react';
import type { ChargesType, MenuItemType } from '@/lib/types';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';


const formSchema = z.object({
  parcelCharge: z.coerce.number().min(0, 'Parcel charge must be a positive number.'),
  isParcelChargePerItem: z.boolean().default(false),
  deliveryCharge: z.coerce.number().min(0, 'Delivery charge must be a positive number.'),
  minimumOrderValue: z.coerce.number().min(0, 'Minimum order value must be a positive number.').optional(),
  latitude: z.coerce.number().min(-90).max(90, 'Invalid latitude.'),
  longitude: z.coerce.number().min(-180).max(180, 'Invalid longitude.'),
  serviceRadius: z.coerce.number().min(0, 'Service radius must be a positive number.'),
  startTime: z.string().optional(),
  closeTime: z.string().optional(),
  extraParcelCharge: z.coerce.number().min(0, 'Extra parcel charge must be a positive number.').optional(),
  extraParcelChargeItemIds: z.array(z.string()).optional(),
});

type SettingsFormValues = z.infer<typeof formSchema>;

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const db = useFirestore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [menuItems, setMenuItems] = useState<MenuItemType[]>([]);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      parcelCharge: 0,
      isParcelChargePerItem: false,
      deliveryCharge: 0,
      minimumOrderValue: 0,
      latitude: 0,
      longitude: 0,
      serviceRadius: 0,
      startTime: '',
      closeTime: '',
      extraParcelCharge: 0,
      extraParcelChargeItemIds: [],
    },
  });

  useEffect(() => {
    if (!db) return;

    const itemsQuery = query(collection(db, 'menu_items'), orderBy('name', 'asc'));
    const itemsUnsubscribe = onSnapshot(itemsQuery, (snapshot) => {
      const items: MenuItemType[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as MenuItemType);
      });
      setMenuItems(items);
    });

    async function fetchSettings() {
      try {
        const settingsRef = doc(db, 'settings', 'charges');
        const docSnap = await getDoc(settingsRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as ChargesType;
          form.reset({
            parcelCharge: data.parcelCharge || 0,
            isParcelChargePerItem: data.isParcelChargePerItem || false,
            deliveryCharge: data.deliveryCharge || 0,
            minimumOrderValue: data.minimumOrderValue || 0,
            latitude: data.latitude || 0,
            longitude: data.longitude || 0,
            serviceRadius: data.serviceRadius || 0,
            startTime: data.startTime || '',
            closeTime: data.closeTime || '',
            extraParcelCharge: data.extraParcelCharge || 0,
            extraParcelChargeItemIds: data.extraParcelChargeItemIds || [],
          });
        }
      } catch (error) {
        console.error("Error fetching settings: ", error);
        toast({
          variant: 'destructive',
          title: 'Error fetching settings',
          description: 'Could not load settings from the database.',
        });
      } finally {
        setLoading(false);
      }
    }
    
    fetchSettings();
    return () => itemsUnsubscribe();
  }, [form, toast, db]);

  const onSubmit = async (values: SettingsFormValues) => {
    if (!db) return;
    setIsSubmitting(true);
    try {
      const settingsRef = doc(db, 'settings', 'charges');
      await setDoc(settingsRef, values, { merge: true });
      toast({
        title: 'Settings Saved!',
        description: 'Your settings have been updated successfully.',
      });
    } catch (error) {
      console.error("Error saving settings: ", error);
      toast({
        variant: 'destructive',
        title: 'Uh oh! Something went wrong.',
        description:
          error instanceof Error
            ? error.message
            : 'There was a problem saving your settings.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Settings</h1>
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>General Settings</CardTitle>
          <CardDescription>
            Manage application-wide settings from here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center items-center h-48">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                <div>
                  <h3 className="text-lg font-medium mb-2">Delivery Hours</h3>
                  <div className="space-y-4 rounded-md border p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="startTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Start Time</FormLabel>
                            <FormControl>
                              <Input type="time" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="closeTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Close Time</FormLabel>
                            <FormControl>
                              <Input type="time" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-medium mb-2">Order Charges</h3>
                   <div className="space-y-4 rounded-md border p-4">
                      <FormField
                        control={form.control}
                        name="minimumOrderValue"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Minimum Order Value (Rs.)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" placeholder="e.g. 150" {...field} />
                            </FormControl>
                             <FormDescription>
                                The subtotal of items required to place an order. Set to 0 to disable.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="parcelCharge"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Parcel Charge (Rs.)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                       <FormField
                        control={form.control}
                        name="isParcelChargePerItem"
                        render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                            <div className="space-y-0.5">
                                <FormLabel>Charge per item</FormLabel>
                                <FormDescription>
                                If enabled, parcel charge will be multiplied by the total number of items.
                                </FormDescription>
                            </div>
                            <FormControl>
                                <Switch
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                />
                            </FormControl>
                            </FormItem>
                        )}
                        />
                      <FormField
                        control={form.control}
                        name="deliveryCharge"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Delivery Charge (Rs.)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                   </div>
                </div>

                <div>
                  <h3 className="text-lg font-medium mb-2">Extra Parcel Charge</h3>
                  <div className="space-y-4 rounded-md border p-4">
                     <FormField
                        control={form.control}
                        name="extraParcelCharge"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Extra Parcel Charge (Rs.)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" placeholder="e.g. 5" {...field} />
                            </FormControl>
                             <FormDescription>
                                An extra charge applied per item for selected items below.
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="extraParcelChargeItemIds"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Items for Extra Charge</FormLabel>
                                <Popover>
                                    <PopoverTrigger asChild>
                                        <FormControl>
                                            <Button
                                                variant="outline"
                                                role="combobox"
                                                className={cn(
                                                "w-full justify-between",
                                                !field.value?.length && "text-muted-foreground"
                                                )}
                                            >
                                                <div className="flex gap-1 flex-wrap">
                                                  {field.value?.length ? `${field.value.length} selected` : "Select items..."}
                                                </div>
                                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                            </Button>
                                        </FormControl>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0">
                                      <Command>
                                        <CommandInput placeholder="Search items..." />
                                        <CommandList>
                                          <CommandEmpty>No items found.</CommandEmpty>
                                          <CommandGroup>
                                            <ScrollArea className="h-48">
                                              {menuItems.map((item) => (
                                                <CommandItem
                                                  value={item.name}
                                                  key={item.id}
                                                  onSelect={() => {
                                                    const selected = field.value || [];
                                                    const isSelected = selected.includes(item.id);
                                                    if (isSelected) {
                                                      field.onChange(selected.filter((id) => id !== item.id));
                                                    } else {
                                                      field.onChange([...selected, item.id]);
                                                    }
                                                  }}
                                                >
                                                  <Check
                                                    className={cn(
                                                      "mr-2 h-4 w-4",
                                                      (field.value || []).includes(item.id) ? "opacity-100" : "opacity-0"
                                                    )}
                                                  />
                                                  {item.name}
                                                </CommandItem>
                                              ))}
                                            </ScrollArea>
                                          </CommandGroup>
                                        </CommandList>
                                      </Command>
                                    </PopoverContent>
                                </Popover>
                                <FormDescription>
                                    Select the items that will have the extra parcel charge applied.
                                </FormDescription>
                                <FormMessage />
                            </FormItem>
                        )}
                        />
                  </div>
                </div>

                <div>
                   <h3 className="text-lg font-medium mb-2">Service Area</h3>
                   <div className="space-y-4 rounded-md border p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="latitude"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Shop Latitude</FormLabel>
                                <FormControl>
                                    <Input type="number" step="any" placeholder="e.g. 11.5367" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="longitude"
                            render={({ field }) => (
                                <FormItem>
                                <FormLabel>Shop Longitude</FormLabel>
                                <FormControl>
                                    <Input type="number" step="any" placeholder="e.g. 78.8253" {...field} />
                                </FormControl>
                                <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                     <FormField
                        control={form.control}
                        name="serviceRadius"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Service Radius (in Kilometers)</FormLabel>
                            <FormControl>
                                <Input type="number" step="0.1" placeholder="e.g. 5" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                   </div>
                </div>

                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
