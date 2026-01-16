'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, orderBy, query, FirestoreError, writeBatch, serverTimestamp, getDocs, where } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import type { MenuItemType, CategoryType } from '@/lib/types';
import menuImages from '@/lib/menu-images.json';
import { useFirestore } from '@/firebase';
import { cn } from '@/lib/utils';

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, Plus, MoreHorizontal, Trash2 } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';

const formSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  price: z.coerce.number().min(0, 'Price must be a positive number.'),
  category: z.string().min(1, 'Please select a category.'),
  imageUrl: z.string().optional(),
  isAvailable: z.boolean().default(true),
  extraParcelCharge: z.coerce.number().min(0, 'Extra charge must be a positive number.').optional(),
});

type MenuItemFormValues = z.infer<typeof formSchema>;

export default function AdminMenuPage() {
  const { toast } = useToast();
  const db = useFirestore();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [menuItems, setMenuItems] = useState<MenuItemType[]>([]);
  const [loading, setLoading] = useState(true);
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemType | null>(null);
  const [categories, setCategories] = useState<CategoryType[]>([]);
  const [isAddCategoryDialogOpen, setIsAddCategoryDialogOpen] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const [newCategoryOrder, setNewCategoryOrder] = useState<number | ''>('');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [filterCategory, setFilterCategory] = useState('all');

  const form = useForm<MenuItemFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      price: 0,
      category: '',
      imageUrl: '',
      isAvailable: true,
      extraParcelCharge: 0,
    },
  });
  
  const addCategoryForm = useForm({
    defaultValues: {
      categoryName: '',
      categoryOrder: '',
    }
  });

  useEffect(() => {
    if (!db) return;

    // Function to ensure default "Combo" category exists
    const ensureComboCategory = async () => {
        const comboCategoryQuery = query(collection(db, 'categories'), where('name', '==', 'Combo'));
        const querySnapshot = await getDocs(comboCategoryQuery);
        if (querySnapshot.empty) {
            // "Combo" category doesn't exist, so create it
            await addDoc(collection(db, 'categories'), { name: 'Combo', order: 0 });
        }
    };
    
    ensureComboCategory();

    const itemsQuery = query(collection(db, 'menu_items'), orderBy('createdAt', 'asc'));
    const itemsUnsubscribe = onSnapshot(
      itemsQuery,
      (querySnapshot) => {
        const items: MenuItemType[] = [];
        querySnapshot.forEach((doc) => {
          const data = doc.data();
          const item = { 
            id: doc.id,
            isAvailable: data.isAvailable !== false, // Default to true if undefined
            ...(data as Omit<MenuItemType, 'id' | 'isAvailable'>) 
          };
          items.push(item);
        });
        setMenuItems(items);
        setLoading(false);
      },
      (error: FirestoreError) => {
        console.error("Error fetching menu items:", error);
        toast({
          variant: 'destructive',
          title: 'Error fetching menu',
          description: 'Could not load menu items from the database.',
        });
        setLoading(false);
      }
    );

    const categoriesQuery = query(collection(db, 'categories'), orderBy('order'));
    const categoriesUnsubscribe = onSnapshot(
      categoriesQuery,
      (querySnapshot) => {
        const cats: CategoryType[] = [];
        querySnapshot.forEach((doc) => {
          cats.push({ id: doc.id, ...(doc.data() as Omit<CategoryType, 'id'>) });
        });
        setCategories(cats);
        setLoading(false);
      },
      (error: FirestoreError) => {
        console.error("Error fetching categories:", error);
        toast({
          variant: 'destructive',
          title: 'Error fetching categories',
          description: 'Could not load categories from the database.',
        });
        setLoading(false);
      }
    )

    return () => {
      itemsUnsubscribe();
      categoriesUnsubscribe();
    };
  }, [db, toast]);

  useEffect(() => {
    if (editingItem) {
      form.reset({
        name: editingItem.name,
        price: editingItem.price,
        category: editingItem.category,
        imageUrl: editingItem.imageUrl || '',
        isAvailable: editingItem.isAvailable !== false,
        extraParcelCharge: editingItem.extraParcelCharge || 0,
      });
      setIsItemDialogOpen(true);
    } else {
      form.reset({ name: '', price: 0, category: '', imageUrl: '', isAvailable: true, extraParcelCharge: 0 });
    }
  }, [editingItem, form]);

  const filteredMenuItems = menuItems.filter(item => 
    filterCategory === 'all' || item.category === filterCategory
  );
  
  const handleToggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedItems(filteredMenuItems.map(item => item.id));
    } else {
      setSelectedItems([]);
    }
  };

  const handleToggleSelectItem = (itemId: string, checked: boolean) => {
    if (checked) {
      setSelectedItems(prev => [...prev, itemId]);
    } else {
      setSelectedItems(prev => prev.filter(id => id !== itemId));
    }
  };

  const handleEditClick = (item: MenuItemType) => {
    setEditingItem(item);
  };

  const handleAddNewClick = () => {
    setEditingItem(null);
    setIsItemDialogOpen(true);
  };
  
  const handleAvailabilityToggle = async (itemId: string, newAvailability: boolean) => {
      if (!db) return;
      const itemRef = doc(db, 'menu_items', itemId);
      try {
          await updateDoc(itemRef, { isAvailable: newAvailability });
          toast({
            title: 'Availability Updated',
            description: `Item visibility has been changed.`,
          });
      } catch (error) {
          console.error("Error updating availability: ", error);
          toast({
              variant: 'destructive',
              title: 'Update Failed',
              description: 'Could not update the item availability.',
          });
      }
  };


  const handleDeleteItem = async (itemId: string) => {
    if (!db) return;
    const itemRef = doc(db, 'menu_items', itemId);
    try {
        await deleteDoc(itemRef);
        toast({
            title: 'Item Deleted',
            description: 'The menu item has been successfully deleted.',
        });
    } catch (error) {
        console.error("Error deleting item: ", error);
        toast({
            variant: 'destructive',
            title: 'Uh oh! Something went wrong.',
            description: 'Could not delete the item.',
        });
    }
  };

  const handleBulkDelete = async () => {
    if (!db || selectedItems.length === 0) return;
    
    const batch = writeBatch(db);
    selectedItems.forEach(id => {
      const itemRef = doc(db, 'menu_items', id);
      batch.delete(itemRef);
    });

    try {
      await batch.commit();
      toast({
        title: 'Items Deleted',
        description: `${selectedItems.length} item(s) have been successfully deleted.`,
      });
      setSelectedItems([]); // Clear selection after deletion
    } catch (error) {
      console.error("Error bulk deleting items: ", error);
      toast({
        variant: 'destructive',
        title: 'Bulk Delete Failed',
        description: 'Could not delete the selected items.',
      });
    }
  };


  const onSubmit = async (values: MenuItemFormValues) => {
    if (!db) return;
    setIsSubmitting(true);
    try {
      const newMenuItemData: Omit<MenuItemType, 'id'> = {
        name: values.name,
        price: values.price,
        category: values.category,
        imageUrl: values.imageUrl || '',
        isAvailable: values.isAvailable,
        extraParcelCharge: values.extraParcelCharge || 0,
      };

      if (editingItem) {
        const itemRef = doc(db, 'menu_items', editingItem.id);
        await updateDoc(itemRef, newMenuItemData);
        toast({
            title: 'Item Updated!',
            description: `${values.name} has been updated.`,
        });
      } else {
        await addDoc(collection(db, 'menu_items'), {
            ...newMenuItemData,
            createdAt: serverTimestamp(),
        });
        toast({
          title: 'Item Added!',
          description: `${values.name} has been added to the menu.`,
        });
      }
      form.reset();
      setIsItemDialogOpen(false);
      setEditingItem(null);
    } catch (error) {
        console.error("Error submitting menu item: ", error);
      toast({
        variant: 'destructive',
        title: 'Uh oh! Something went wrong.',
        description:
          error instanceof Error
            ? error.message
            : 'There was a problem with your request.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddCategory = async () => {
    if (!db) return;
    if (newCategory && newCategoryOrder !== '' && !categories.some(c => c.name === newCategory)) {
        const newCatData: Omit<CategoryType, 'id'> = { name: newCategory, order: Number(newCategoryOrder) };
        try {
            await addDoc(collection(db, 'categories'), newCatData);
            form.setValue('category', newCategory);
            toast({
                title: 'Category Added',
                description: `"${newCategory}" has been added.`,
            });
        } catch (error) {
            console.error("Error adding category: ", error);
            toast({
                variant: 'destructive',
                title: 'Failed to add category',
                description: 'Could not save the new category to the database.'
            });
        }
    }
    setNewCategory('');
    setNewCategoryOrder('');
    setIsAddCategoryDialogOpen(false);
  };
  
  const handleDialogClose = (open: boolean) => {
    if (!open) {
      setEditingItem(null);
    }
    setIsItemDialogOpen(open);
  };
  
  const allItemsSelected = selectedItems.length > 0 && selectedItems.length === filteredMenuItems.length;


  return (
    <div className="container mx-auto py-8 relative">
      <h1 className="text-3xl font-bold mb-6">Manage Menu</h1>
      <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
              <div>
                <CardTitle>Current Menu</CardTitle>
                <CardDescription>A list of all items on your menu.</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Select value={filterCategory} onValueChange={setFilterCategory}>
                  <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue placeholder="Filter by category" />
                  </SelectTrigger>
                  <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      {categories.map((cat) => (
                          <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {selectedItems.length > 0 && (
                  <AlertDialog>
                      <AlertDialogTrigger asChild>
                          <Button variant="destructive">
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete ({selectedItems.length})
                          </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                          <AlertDialogHeader>
                              <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                              <AlertDialogDescription>
                                  This action cannot be undone. This will permanently delete the {selectedItems.length} selected item(s).
                              </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={handleBulkDelete} className="bg-destructive hover:bg-destructive/90">
                                  Delete
                              </AlertDialogAction>
                          </AlertDialogFooter>
                      </AlertDialogContent>
                  </AlertDialog>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent>
              <Table>
                  <TableHeader>
                      <TableRow>
                          <TableHead className="w-[50px]">
                            <Checkbox 
                              checked={allItemsSelected}
                              onCheckedChange={handleToggleSelectAll}
                              aria-label="Select all"
                            />
                          </TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Availability</TableHead>
                          <TableHead>Extra Charge</TableHead>
                          <TableHead className="text-right">Price</TableHead>
                          <TableHead><span className="sr-only">Actions</span></TableHead>
                      </TableRow>
                  </TableHeader>
                  <TableBody>
                      {loading ? (
                          <TableRow>
                              <TableCell colSpan={7} className="text-center">Loading...</TableCell>
                          </TableRow>
                      ) : filteredMenuItems.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center">
                              {filterCategory === 'all' ? 'No items in the menu yet.' : `No items in category "${filterCategory}".`}
                            </TableCell>
                          </TableRow>
                      ) : filteredMenuItems.map((item) => (
                          <TableRow key={item.id} data-state={selectedItems.includes(item.id) && "selected"} className={cn(!item.isAvailable && 'bg-muted/50')}>
                              <TableCell>
                                <Checkbox
                                  checked={selectedItems.includes(item.id)}
                                  onCheckedChange={(checked) => handleToggleSelectItem(item.id, !!checked)}
                                  aria-label={`Select ${item.name}`}
                                />
                              </TableCell>
                              <TableCell className="font-medium">{item.name}</TableCell>
                              <TableCell>{item.category}</TableCell>
                              <TableCell>
                                <Switch
                                    checked={item.isAvailable}
                                    onCheckedChange={(checked) => handleAvailabilityToggle(item.id, checked)}
                                    aria-label="Toggle item availability"
                                />
                              </TableCell>
                              <TableCell>Rs.{(item.extraParcelCharge || 0).toFixed(2)}</TableCell>
                              <TableCell className="text-right">Rs.{item.price.toFixed(2)}</TableCell>
                              <TableCell className="text-right">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon">
                                            <MoreHorizontal className="h-4 w-4" />
                                            <span className="sr-only">Menu</span>
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem onClick={() => handleEditClick(item)}>
                                            Edit
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive">
                                                    Delete
                                                </DropdownMenuItem>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        This action cannot be undone. This will permanently delete the menu item.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => handleDeleteItem(item.id)} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                              </TableCell>
                          </TableRow>
                      ))}
                  </TableBody>
              </Table>
          </CardContent>
      </Card>
      
        <Button onClick={handleAddNewClick} className="fixed bottom-8 right-8 h-16 w-16 rounded-full shadow-lg" size="icon">
            <Plus className="h-8 w-8" />
            <span className="sr-only">Add New Item</span>
        </Button>
      
      <Dialog open={isItemDialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingItem ? 'Edit Item' : 'Add New Item'}</DialogTitle>
            <DialogDescription>
              {editingItem ? 'Update the details for this menu item.' : 'Fill out the form to add a new item to your menu.'}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="space-y-4"
            >
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Item Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="extraParcelCharge"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Extra Parcel Charge (Rs.)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} />
                    </FormControl>
                    <FormDescription>
                      An optional extra charge for this specific item.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <div className="flex items-center gap-2">
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categories.map((cat) => (
                            <SelectItem key={cat.id} value={cat.name}>{cat.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button type="button" variant="outline" size="icon" onClick={() => setIsAddCategoryDialogOpen(true)}>
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="imageUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Select Image</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select an image" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {menuImages.images.map((image) => (
                          <SelectItem key={image.name} value={image.path}>
                            {image.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
                <FormField
                control={form.control}
                name="isAvailable"
                render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                    <div className="space-y-0.5">
                        <FormLabel>Available</FormLabel>
                        <FormDescription>
                        Is this item available for customers to order?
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
              <DialogFooter>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {editingItem ? 'Save Changes' : 'Add Item'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isAddCategoryDialogOpen} onOpenChange={setIsAddCategoryDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Category</DialogTitle>
            <DialogDescription>
              Enter the name and display order for the new category.
            </DialogDescription>
          </DialogHeader>
          <Form {...addCategoryForm}>
            <form onSubmit={(e) => { e.preventDefault(); handleAddCategory(); }} className="space-y-4">
              <FormItem>
                  <FormLabel>Category Name</FormLabel>
                  <FormControl>
                    <Input
                    placeholder="e.g., Snacks"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    />
                  </FormControl>
              </FormItem>
              <FormItem>
                  <FormLabel>Order Number</FormLabel>
                  <FormControl>
                    <Input
                    type="number"
                    placeholder="e.g., 4"
                    value={newCategoryOrder}
                    onChange={(e) => setNewCategoryOrder(e.target.value === '' ? '' : Number(e.target.value))}
                    />
                  </FormControl>
              </FormItem>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsAddCategoryDialogOpen(false)}>Cancel</Button>
                <Button type="submit">Add Category</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
