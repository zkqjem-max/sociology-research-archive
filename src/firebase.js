import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Firebase 콘솔에서 복사한 설정값 (수업용 간편 연동: .env 미사용)
const firebaseConfig = {
  apiKey: 'AIzaSyAM_anuQh37rTcuFjQRwXo6ePbBCRDVhJc',
  authDomain: 'dlaa-b61ab.firebaseapp.com',
  projectId: 'dlaa-b61ab',
  storageBucket: 'dlaa-b61ab.firebasestorage.app',
  messagingSenderId: '422802722250',
  appId: '1:422802722250:web:3344594bbb13dd26e41333',
  measurementId: 'G-9XYQX60XPX',
};

// 관리자 전용 구글 이메일 주소
export const ADMIN_EMAIL = 'zkqjem@gmail.com';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
