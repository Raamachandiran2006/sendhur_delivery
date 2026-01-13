'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { doc, getDoc, setDoc } from 'firebase/firestore';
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
import { Loader2 } from 'lucide-react';
import type { OfferType } from '@/lib/types';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const formSchema = z.object({
  name: z.string().min(2, 'Offer name must be at least 2 characters.'),
  description: z.string().min(10, 'Description must be at least 10 characters.'),
  type: z.enum(['percentage', 'fixed']),
  value: z.coerce.number().min(0, 'Value must be a positive number.'),
  isActive: z.boolean().default(false),
});

type OfferFormValues = z.infer<typeof formSchema>;

export default function AdminOfferPage() {
  const { toast } = useToast();
  const db = useFirestore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  const form = useForm<OfferFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      description: '',
      type: 'fixed',
      value: 0,
      isActive: false,
    },
  });

  useEffect(() => {
    async function fetchOffer() {
      if (!db) return;
      try {
        const offerRef = doc(db, 'settings', 'offer');
        const docSnap = await getDoc(offerRef);
        if (docSnap.exists()) {
          const data = docSnap.data() as OfferType;
          form.reset(data);
        }
      } catch (error) {
        console.error("Error fetching offer: ", error);
        toast({
          variant: 'destructive',
          title: 'Error fetching offer',
          description: 'Could not load the offer from the database.',
        });
      } finally {
        setLoading(false);
      }
    }
    if(db) fetchOffer();
  }, [form, toast, db]);

  const onSubmit = async (values: OfferFormValues) => {
    if (!db) return;
    setIsSubmitting(true);
    try {
      const offerRef = doc(db, 'settings', 'offer');
      await setDoc(offerRef, values, { merge: true });
      toast({
        title: 'Offer Saved!',
        description: 'Your offer settings have been updated.',
      });
    } catch (error) {
      console.error("Error saving offer: ", error);
      toast({
        variant: 'destructive',
        title: 'Uh oh! Something went wrong.',
        description:
          error instanceof Error
            ? error.message
            : 'There was a problem saving your offer.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto py-8">
      <h1 className="text-3xl font-bold mb-6">Manage Offer</h1>
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Discount Offer</CardTitle>
          <CardDescription>
            Create and manage a single, store-wide discount offer. The description will be shown on the home page.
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
                 <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 shadow-sm">
                      <div className="space-y-0.5">
                          <FormLabel>Enable Offer</FormLabel>
                          <FormDescription>
                           Turn this offer on or off for all customers.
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
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Offer Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., 'Grand Opening Discount'" {...field} />
                      </FormControl>
                      <FormDescription>This will be displayed to the customer at checkout.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Offer Description</FormLabel>
                      <FormControl>
                        <Textarea placeholder="e.g., 'Get 20% off on all pizzas!'" {...field} />
                      </FormControl>
                      <FormDescription>This will be shown as a rotating banner on the home page.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Discount Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a discount type" />
                            </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                            <SelectItem value="fixed">Fixed Amount</SelectItem>
                            <SelectItem value="percentage">Percentage</SelectItem>
                            </SelectContent>
                        </Select>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                    <FormField
                    control={form.control}
                    name="value"
                    render={({ field }) => (
                        <FormItem>
                        <FormLabel>Discount Value</FormLabel>
                        <FormControl>
                            <Input type="number" step="0.01" {...field} />
                        </FormControl>
                        <FormDescription>Enter Rs. or % value.</FormDescription>
                        <FormMessage />
                        </FormItem>
                    )}
                    />
                </div>

                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Save Offer
                </Button>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
