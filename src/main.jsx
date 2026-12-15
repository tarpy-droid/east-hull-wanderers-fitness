
import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  query,
  orderBy,
  doc,
  getDoc,
  setDoc,
  where,
  writeBatch
} from "firebase/firestore";
import {
  Trophy,
  Timer,
  Users,
  TrendingUp,
  LogIn,
  LogOut,
  Upload,
  UserRound,
  ShieldCheck
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from "recharts";
import "./style.css";
import clubLogo from "../east-hull-logo.png";
const firebaseConfig = {
  apiKey: "AIzaSyAI91F6ZvlQzW2xcIFsf8wjFthtgWURvJM",
  authDomain: "east-hull-wanderers-fitness.firebaseapp.com",
  projectId: "east-hull-wanderers-fitness",
  storageBucket: "east-hull-wanderers-fitness.firebasestorage.app",
  messagingSenderId: "154061014971",
  appId: "1:154061014971:web:ef4336cc33aabe0e30a69e",
  measurementId: "G-VNCM59PLNK"
};

const firebaseReady = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

const app = firebaseReady ? initializeApp(firebaseConfig) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;

const groups = [
  "Under 9s",
  "Under 10s",
  "Under 11s",
  "Under 12s",
  "Under 13s",
  "Under 16s",
  "Under 18s",
  "Mens",
  "Coaches"
];

const admins = (
  import.meta.env.VITE_ADMIN_EMAILS || ""
)
  .split(",")
  .map(x => x.trim().toLowerCase())
  .filter(Boolean);

const demoRows = [
  {
    id: "demo1",
    runnerName: "Sample Runner 1",
    group: "Under 10s",
    timeSeconds: 592,
    date: "2026-12-06"
  },
  {
    id: "demo2",
    runnerName: "Sample Runner 2",
