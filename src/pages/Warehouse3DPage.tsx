import { useEffect, useState, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Text, Html, Stars, BakeShadows, ContactShadows } from "@react-three/drei";
import { fetchProducts, updateProduct } from "../lib/api";
import { formatCurrency } from "../lib/utils";
import * as THREE from "three";
import { X } from "lucide-react";

// Represents a single product box in the 3D space
function ProductShelf({ product, onSelect, selectedId }: { product: any, onSelect: (p:any) => void, selectedId: string | null }) {
  const isSelected = selectedId === product.id;
  const meshRef = useRef<THREE.Mesh>(null);
  const color = product.quantity < 10 ? "#f43f5e" : (product.quantity > 50 ? "#10b981" : "#6366f1");
  const material = useMemo(() => new THREE.MeshStandardMaterial({ 
    color, 
    roughness: 0.3,
    metalness: 0.2,
    emissive: isSelected ? new THREE.Color(color).multiplyScalar(0.5) : new THREE.Color(0x000000)
  }), [color, isSelected]);

  const height = Math.max(0.5, Math.min(product.quantity / 20, 3)); // scale height by quantity

  // A simple bobbing animation if selected
  useFrame(({ clock }) => {
    if (meshRef.current && isSelected) {
      meshRef.current.position.y = (height / 2) + Math.sin(clock.getElapsedTime() * 3) * 0.1;
    } else if (meshRef.current) {
      meshRef.current.position.y = height / 2;
    }
  });

  return (
    <group position={[product.posX || 0, 0, product.posZ || 0]} onClick={(e) => { e.stopPropagation(); onSelect(product); }}>
      <mesh ref={meshRef} castShadow receiveShadow material={material}>
        <boxGeometry args={[1, height, 1]} />
      </mesh>
      
      {/* Product Label */}
      <Text
        position={[0, height + 0.3, 0]}
        fontSize={0.2}
        color="#1f2937"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="#ffffff"
      >
        {product.name}
      </Text>
      <Text
        position={[0, height + 0.05, 0]}
        fontSize={0.15}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.015}
        outlineColor="#ffffff"
      >
        {product.quantity} unit{product.quantity > 1 ? 's' : ''}
      </Text>
    </group>
  );
}

function WarehouseLayout({ products, onSelectProduct, selectedId }: { products: any[], onSelectProduct: (p:any) => void, selectedId: string | null }) {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight 
        position={[10, 10, 10]} 
        intensity={1} 
        castShadow 
        shadow-mapSize={1024}
      />
      <pointLight position={[-10, -10, -10]} intensity={0.5} />
      <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
      
      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow onClick={() => onSelectProduct(null)}>
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color="#e5e7eb" roughness={0.8} />
      </mesh>
      
      <gridHelper args={[50, 50, "#cbd5e1", "#f1f5f9"]} position={[0, 0, 0]} />
      <ContactShadows position={[0, 0, 0]} scale={50} blur={2} far={10} />

      {/* Racks/Products */}
      {products.map(p => (
        <ProductShelf key={p.id} product={p} onSelect={onSelectProduct} selectedId={selectedId} />
      ))}
    </>
  );
}

export default function Warehouse3DPage() {
  const [products, setProducts] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  useEffect(() => {
    fetchProducts().then(setProducts).catch((err) => console.warn("Warehouse fetch warning:", err));
  }, []);

  const handleUpdateQuantity = async (delta: number) => {
    if (!selectedProduct) return;
    const newQty = Math.max(0, selectedProduct.quantity + delta);
    try {
      await updateProduct(selectedProduct.id, { ...selectedProduct, quantity: newQty });
      setProducts(prev => prev.map(p => p.id === selectedProduct.id ? { ...p, quantity: newQty } : p));
      setSelectedProduct({ ...selectedProduct, quantity: newQty });
    } catch (error) {
      console.warn("Update quantity warning:", error);
      alert("Erreur lors de la mise à jour");
    }
  };

  return (
    <div className="relative w-full h-[calc(100vh-140px)] md:h-[calc(100vh-100px)] bg-gray-100 dark:bg-zinc-900 rounded-3xl overflow-hidden shadow-inner border border-gray-200 dark:border-zinc-800">
      
      <div className="absolute top-4 left-4 z-10 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-md px-4 py-2 rounded-xl border border-gray-200 dark:border-zinc-700 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">Vue Entrepôt 3D</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400">Clic & Glisser pour pivoter. Molette pour zoomer.</p>
        <div className="flex items-center gap-3 mt-2 text-[10px] font-medium text-gray-500">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Épuisé (&lt;10)</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-500"></span> Normal</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Plein (&gt;50)</span>
        </div>
      </div>

      <Canvas shadows camera={{ position: [5, 5, 5], fov: 50 }}>
        <BakeShadows />
        <WarehouseLayout 
          products={products} 
          onSelectProduct={setSelectedProduct} 
          selectedId={selectedProduct?.id || null} 
        />
        <OrbitControls makeDefault maxPolarAngle={Math.PI / 2 - 0.05} minDistance={2} maxDistance={20} />
      </Canvas>

      {/* Selected Product Overlay UI */}
      {selectedProduct && (
        <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-xl border border-gray-200 dark:border-zinc-700 rounded-2xl shadow-2xl p-5 z-20 transition-all">
          <button 
            onClick={() => setSelectedProduct(null)}
            className="absolute top-3 right-3 p-1.5 text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          
          <div className="pr-6">
            <h3 className="text-lg font-bold truncate">{selectedProduct.name}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{selectedProduct.category}</p>
          </div>
          
          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="bg-gray-50 dark:bg-zinc-800 p-3 rounded-xl">
              <span className="block text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400">Prix Unitaire</span>
              <span className="block text-sm font-semibold mt-1">{formatCurrency(selectedProduct.price)}</span>
            </div>
            <div className="bg-gray-50 dark:bg-zinc-800 p-3 rounded-xl">
              <span className="block text-[10px] uppercase font-bold text-gray-500 dark:text-gray-400">En Stock</span>
              <span className={selectedProduct.quantity < 10 ? 'block text-sm font-semibold mt-1 text-rose-500' : 'block text-sm font-semibold mt-1'}>
                {selectedProduct.quantity}
              </span>
            </div>
          </div>

          <div className="mt-5 border-t border-gray-100 dark:border-zinc-800 pt-5">
            <span className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-3">Ajustement Rapide</span>
            <div className="flex gap-2">
              <button 
                onClick={() => handleUpdateQuantity(-1)}
                className="flex-1 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 rounded-xl font-medium transition-colors"
              >
                -1
              </button>
              <button 
                onClick={() => handleUpdateQuantity(1)}
                className="flex-1 py-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/20 rounded-xl font-medium transition-colors"
              >
                +1
              </button>
              <button 
                onClick={() => handleUpdateQuantity(10)}
                className="flex-1 py-2 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/20 rounded-xl font-medium transition-colors"
              >
                +10
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
