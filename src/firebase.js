import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBVeIShyoqmdOYloRfLegpLAaN_a71k5LQ",
  authDomain: "farmasi-con-yessenia-cr.firebaseapp.com",
  projectId: "farmasi-con-yessenia-cr",
  storageBucket: "farmasi-con-yessenia-cr.firebasestorage.app",
  messagingSenderId: "796714190512",
  appId: "1:796714190512:web:d9c6dbd9fe27b27f641d75",
  measurementId: "G-17FMZW9QFJ"
};
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
