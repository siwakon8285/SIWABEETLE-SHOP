import React, { useEffect, useState, useRef } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import QRCode from 'react-native-qrcode-svg';
import ViewShot from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';
import * as ImagePicker from 'expo-image-picker';

import { getOrderUseCase } from '../../application/use-cases/get-order';
import { generateQRUseCase } from '../../application/use-cases/generate-qr';
import { uploadSlipUseCase } from '../../application/use-cases/upload-slip';
import { orderRepositoryImpl } from '../../infrastructure/repositories/orderRepositoryImpl';
import { paymentRepositoryImpl } from '../../infrastructure/repositories/paymentRepositoryImpl';
import { Order } from '../../domain/entities/order';
import { PaymentPromptPay } from '../../domain/entities/payment';

export default function PaymentScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  
  const [order, setOrder] = useState<Order | null>(null);
  const [qrData, setQrData] = useState<PaymentPromptPay | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSavingQR, setIsSavingQR] = useState(false);
  
  const viewShotRef = useRef<ViewShot>(null);

  useEffect(() => {
    if (orderId) {
      loadData();
    }
  }, [orderId]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const loadedOrder = await getOrderUseCase(orderRepositoryImpl, orderId);
      setOrder(loadedOrder);

      if (loadedOrder.status === 'pending_payment') {
        const qrPayload = await generateQRUseCase(paymentRepositoryImpl, orderId);
        setQrData(qrPayload);
      }
    } catch (err: unknown) {
      const error = err as { message?: string };
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถโหลดข้อมูลการชำระเงินได้');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveQR = async () => {
    if (!viewShotRef.current?.capture) return;
    
    try {
      setIsSavingQR(true);
      // ขอ Permission
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('แจ้งเตือน', 'กรุณาอนุญาตให้แอปเข้าถึงคลังภาพเพื่อบันทึก QR Code');
        return;
      }

      const uri = await viewShotRef.current.capture();
      await MediaLibrary.saveToLibraryAsync(uri);
      
      Alert.alert('สำเร็จ', 'บันทึก QR Code ลงในคลังภาพเรียบร้อยแล้ว');
    } catch (error) {
      console.error('Save QR error:', error);
      Alert.alert('ข้อผิดพลาด', 'ไม่สามารถบันทึก QR Code ได้');
    } finally {
      setIsSavingQR(false);
    }
  };

  const handleUploadSlip = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('แจ้งเตือน', 'กรุณาอนุญาตให้แอปเข้าถึงคลังภาพเพื่ออัปโหลดสลิป');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        base64: true,
      });

      if (result.canceled || !result.assets[0]) {
        return;
      }

      const asset = result.assets[0];
      const uri = asset.uri;
      const base64Data = asset.base64;
      
      // หา extension
      const ext = uri.split('.').pop()?.toLowerCase() || 'jpg';
      let type = 'image/jpeg';
      if (ext === 'png') type = 'image/png';
      else if (ext === 'webp') type = 'image/webp';
      else if (ext === 'jpg' || ext === 'jpeg') type = 'image/jpeg';
      else {
        Alert.alert('แจ้งเตือน', 'รองรับเฉพาะไฟล์รูปภาพ (JPEG, PNG, WEBP) เท่านั้น');
        return;
      }

      setIsUploading(true);

      const base64String = `data:${type};base64,${base64Data}`;

      const updatedOrder = await uploadSlipUseCase(paymentRepositoryImpl, {
        orderId,
        uri,
        name: `slip_${orderId}.${ext}`,
        type,
        size: asset.fileSize,
        base64: base64String,
      });

      setOrder(updatedOrder);
      Alert.alert('สำเร็จ', 'อัปโหลดสลิปสำเร็จ กรุณารอแอดมินตรวจสอบ');
      
    } catch (err: unknown) {
      const error = err as { message?: string };
      console.error('Upload slip error:', error);
      Alert.alert('ข้อผิดพลาด', error.message || 'ไม่สามารถอัปโหลดสลิปได้');
    } finally {
      setIsUploading(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest items-center justify-center">
        <ActivityIndicator size="large" color="#8bc34a" />
        <Text className="mt-4 text-white/80 font-prompt">กำลังโหลดข้อมูลการชำระเงิน...</Text>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView className="flex-1 bg-deep-forest items-center justify-center">
        <Text className="text-white/80 font-prompt">ไม่พบข้อมูลคำสั่งซื้อ</Text>
        <Pressable onPress={() => router.replace('/(tabs)')} className="mt-4 px-6 py-2 bg-moss-green border border-glass-border rounded-xl">
          <Text className="text-white font-prompt">กลับหน้าแรก</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-deep-forest">
      <View className="bg-dark-canopy px-4 py-4 border-b border-glass-border">
        <Text className="text-xl font-bold font-outfit text-white text-center">ชำระเงิน</Text>
      </View>

      <ScrollView className="flex-1" contentContainerStyle={{ padding: 16 }}>
        <View className="bg-[#f8f9fa] p-4 rounded-xl shadow-sm border border-gray-200 mb-4 items-center">
          <Text className="text-gray-600 font-prompt mb-1">รหัสคำสั่งซื้อ</Text>
          <Text className="text-lg font-bold font-outfit text-forest-900 mb-4">{order.order_id}</Text>

          <Text className="text-gray-600 font-prompt mb-1">ยอดชำระเงิน</Text>
          <Text className="text-3xl font-bold text-amber-600 mb-6">฿{order.total.toLocaleString()}</Text>

          {order.status === 'pending_payment' && qrData ? (
            <View className="items-center w-full">
              <ViewShot ref={viewShotRef} options={{ format: 'png', quality: 1.0 }} style={{ backgroundColor: 'white', padding: 20, borderRadius: 12 }}>
                <View className="items-center">
                  <Text className="text-lg font-bold text-blue-900 mb-4 font-prompt">Thai QR Payment</Text>
                  <QRCode
                    value={qrData.qr_payload}
                    size={200}
                    color="black"
                    backgroundColor="white"
                  />
                  <Text className="text-gray-500 text-xs mt-4 font-prompt text-center">สแกนด้วยแอปพลิเคชันธนาคาร{'\n'}เพื่อชำระเงิน</Text>
                </View>
              </ViewShot>

              <Pressable 
                onPress={handleSaveQR} 
                disabled={isSavingQR}
                className={`mt-4 px-6 py-3 rounded-xl border border-moss-green flex-row items-center ${isSavingQR ? 'opacity-50' : ''}`}
              >
                {isSavingQR ? <ActivityIndicator size="small" color="#4caf50" className="mr-2" /> : null}
                <Text className="text-moss-green font-bold font-prompt">
                  {isSavingQR ? 'กำลังบันทึก...' : 'บันทึก QR Code'}
                </Text>
              </Pressable>

              <View className="h-px bg-gray-200 w-full my-6" />

              <Text className="font-bold font-prompt mb-3 text-forest-900">แนบสลิปโอนเงิน</Text>
              
              <Pressable
                onPress={handleUploadSlip}
                disabled={isUploading}
                className={`w-full py-4 rounded-xl items-center ${isUploading ? 'bg-gray-400' : 'bg-moss-green'}`}
              >
                {isUploading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text className="text-white font-bold font-prompt">อัปโหลดสลิป</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View className="items-center py-6">
              <Text className="text-xl mb-4">{order.status === 'pending_confirmation' ? 'รอตรวจสอบสลิป ⏳' : 'ชำระเงินเรียบร้อย ✅'}</Text>
              <Text className="text-gray-500 font-prompt text-center">
                {order.status === 'pending_confirmation' ? 'กรุณารอแอดมินตรวจสอบการชำระเงิน\nเราจะแจ้งให้ทราบเมื่อยืนยันแล้ว' : 'ขอบคุณที่อุดหนุน Siwabeetle Shop'}
              </Text>
              <Pressable onPress={() => router.replace('/(tabs)')} className="mt-8 px-8 py-3 bg-moss-green rounded-xl">
                <Text className="text-white font-prompt font-bold">กลับหน้าแรก</Text>
              </Pressable>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
