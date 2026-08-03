import React, { useContext, useEffect } from 'react'
import { ShopContext } from '../context/ShopContext'
import {useParams} from 'react-router-dom'
import Breadcrumbs from '../components/breadcrumbs/Breadcrumbs';
import ProductDisplay from '../components/productdisplay/ProductDisplay';

const Product = () => {

  const { all_product } = useContext(ShopContext);
  const {productId} = useParams();
  const product = all_product.find((e)=>e.id === Number(productId))

  // Track page view for analytics
  useEffect(() => {
    if (product) {
      fetch('http://localhost:4000/trackview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(localStorage.getItem('auth-token') && {
            'auth-token': localStorage.getItem('auth-token'),
          }),
        },
        body: JSON.stringify({ productId: product.id, category: product.category }),
      }).catch(() => { /* silent — analytics shouldn't break UX */ });
    }
  }, [product]);

  return (
    <div>
      <Breadcrumbs product={product}/>
      <ProductDisplay product={product} />
    </div>
  )
}

export default Product
