import React, { useContext, useState } from 'react'
import './CartItems.css'
import { ShopContext } from '../../context/ShopContext'
import remove_icon from '../assests/images/cart_cross_icon.png'

const CartItems = () => {

    const {all_product,cartItem,removeFromCart,getTotalCartAmount} = useContext(ShopContext)
    const [ordering, setOrdering] = useState(false);
    const [orderMsg, setOrderMsg] = useState('');

    const handleProceed = async () => {
        const token = localStorage.getItem('auth-token');
        if (!token) {
            setOrderMsg('Please login to place an order.');
            return;
        }

        // Build items array from cartItem map
        const items = [];
        for (const product of all_product) {
            const qty = cartItem[product.id];
            if (qty > 0) {
                items.push({
                    productId: product.id,
                    name: product.name,
                    category: product.category,
                    price: product.new_price,
                    quantity: qty,
                });
            }
        }

        if (items.length === 0) {
            setOrderMsg('Your cart is empty.');
            return;
        }

        const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
        setOrdering(true);
        setOrderMsg('');

        try {
            const res = await fetch('http://localhost:4000/placeorder', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'auth-token': token,
                },
                body: JSON.stringify({ items, total: Math.round(total * 100) / 100 }),
            });
            const data = await res.json();
            if (data.success) {
                setOrderMsg('🎉 Order placed! Check Analytics to see it reflected.');
                window.location.reload(); // clears cart view
            } else {
                setOrderMsg('Order failed: ' + data.error);
            }
        } catch (err) {
            setOrderMsg('Could not reach server. Is the backend running?');
        } finally {
            setOrdering(false);
        }
    };

  return (
    <div className='cartitems'>
      <div className="cartitems-main">
        <p>Products</p>
        <p>Title</p>
        <p>Price</p>
        <p>Quantity</p>
        <p>Total</p>
        <p>Remove</p>
      </div>
      <hr/>
      {all_product.map((e)=>{
        if(cartItem[e.id]>0){
            return(
            <div key={e.id}>
                <div className="cartitems-format cartitems-main">
                    <img src={e.image} className='carticon-product' alt="" />
                    <p>{e.name}</p>
                    <p>${e.new_price}</p>
                    <button className='cartitems-quatity'>{cartItem[e.id]}</button>
                    <p>${e.new_price*cartItem[e.id]}</p>
                    <img className='carticon-remove' src={remove_icon} onClick={()=>{removeFromCart(e.id)}} alt="" />
                </div>
                <hr/>
            </div>
            )
        }
        return null;
      })}
      
      <div className="cartitems-down">
        <div className="cartitems-total">
            <h1>Cart Total</h1>
            <div>
                <div className="cartitems-total-items">
                    <p>Subtotal</p>
                    <p>${getTotalCartAmount()}</p>
                </div>
                <div className="cartitems-total-items">
                    <p>Shipping Fees</p>
                    <p>Free</p>
                </div>
                <hr />
                <div className="cartitems-total-items">
                    <h3>Total</h3>
                    <p>${getTotalCartAmount()}</p>
                </div>
            </div>
            <button
                onClick={handleProceed}
                disabled={ordering}
                id="cart-proceed-btn"
            >
                {ordering ? 'Placing Order…' : 'Proceed'}
            </button>
            {orderMsg && (
                <p style={{ marginTop: '12px', fontSize: '0.85rem', color: orderMsg.startsWith('🎉') ? '#10b981' : '#ef4444' }}>
                    {orderMsg}
                </p>
            )}
        </div>
      </div>
    </div>
  )
}

export default CartItems
