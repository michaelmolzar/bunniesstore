import React, { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, getUserFriendlyErrorMessage } from '../firebase';
import { ShoppingCart, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

interface Product {
  id: string;
  name: string;
  price: number;
  sizes: string[];
  imageUrl?: string;
}

const Products = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'jerseys'), (snapshot) => {
      const productData: Product[] = [];
      snapshot.forEach((doc) => {
        productData.push({ id: doc.id, ...doc.data() } as Product);
      });
      setProducts(productData);
      setLoading(false);
    }, (error) => {
      toast.error(getUserFriendlyErrorMessage(error));
      handleFirestoreError(error, OperationType.LIST, 'jerseys');
    });

    return () => unsubscribe();
  }, []);

  if (loading) return <div className="text-center py-10">Lade Produkte...</div>;

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="font-hero text-4xl md:text-5xl text-primary mb-8 border-b-4 border-primary pb-4 inline-block">Vereinskollektion</h1>
      
      {products.length === 0 ? (
        <div className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary p-8 text-center text-primary font-bold">
          <p className="mb-4 text-xl">AKTUELL SIND KEINE PRODUKTE VERFÜGBAR.</p>
          <p className="text-sm uppercase tracking-wider">Administratoren können im Admin-Dashboard neue Produkte hinzufügen.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8 lg:gap-10">
          {products.map((product) => (
            <div key={product.id} className="bg-white rounded-none shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-4 border-primary overflow-hidden flex flex-col transition-transform hover:-translate-y-2 hover:shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
              <div className="h-56 md:h-64 lg:h-72 bg-background border-b-4 border-primary flex items-center justify-center relative">
                {product.imageUrl ? (
                  <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="text-primary flex flex-col items-center">
                    <Tag className="w-12 h-12 mb-2" />
                    <span className="text-sm font-bold uppercase tracking-wider">Kein Bild verfügbar</span>
                  </div>
                )}
                <div className="absolute top-4 right-4 bg-accent px-4 py-2 rounded-none text-lg font-hero text-white border-2 border-primary shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                  €{product.price.toFixed(2)}
                </div>
              </div>
              
              <div className="p-6 flex flex-col flex-grow">
                <h3 className="text-2xl font-hero text-primary mb-2">{product.name}</h3>
                <div className="mb-6 flex-grow">
                  <p className="text-sm font-bold text-primary uppercase tracking-wider mb-2">Verfügbare Größen:</p>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map(size => (
                      <span key={size} className="inline-flex items-center px-3 py-1 rounded-none text-sm font-bold bg-white border-2 border-primary text-primary shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                        {size}
                      </span>
                    ))}
                  </div>
                </div>
                
                <button
                  onClick={() => navigate('/dashboard', { state: { selectedProductId: product.id } })}
                  className="w-full inline-flex items-center justify-center px-4 py-4 border-2 border-primary bg-primary text-white rounded-none shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] text-xl font-hero uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all hover:bg-highlight hover:text-primary hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  <ShoppingCart className="w-6 h-6 mr-2" />
                  JETZT BESTELLEN
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Products;
