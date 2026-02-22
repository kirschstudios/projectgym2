// Import the functions you need from the SDKs you need
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, where, orderBy } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDHbuUnWGH83j7EjG70he7WtmdprrKTD9I",
  authDomain: "projectgym-bd9a5.firebaseapp.com",
  projectId: "projectgym-bd9a5",
  storageBucket: "projectgym-bd9a5.firebasestorage.app",
  messagingSenderId: "908223011254",
  appId: "1:908223011254:web:e5058062cf55eb0aef8917"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export { collection, addDoc, getDocs, query, where, orderBy };