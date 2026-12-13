import { handleCheckout } from "@/helpers/functionalHelpers";
import { getCartDataFromRedux } from "@/helpers/getters";
import { updateCartData } from "@/helpers/updators";
import { setPromoCode } from "@/lib/redux/slices/checkoutSlice";
import { store } from "@/lib/redux/store";
import { paystackCreateOrder } from "@/routes/api";
import { ApiResponse, PaystackCreateOrderResponse } from "@/types/ApiResponse";
import { addToast, Button } from "@heroui/react";
import React, { FC, useEffect, useState } from "react";
import { useDispatch } from "react-redux";

// ✅ PayStack Types
interface PayStackResponse {
  reference: string;
  status: string;
  message: string;
  trans: string;
  transaction: string;
  trxref: string;
}

interface PayStackOrderData {
  transaction: {
    id: number;
    transaction_id: string;
    uuid: string;
    amount: string;
    currency?: string;
    currency_code?: string;
    payment_method: string;
    payment_status: string;
  };
  payment_response: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

declare global {
  interface Window {
    PaystackPop?: new () => {
      resumeTransaction(
        accessCode: string,
        options: {
          onSuccess: (response: PayStackResponse) => void;
          onCancel: () => void;
        }
      ): void;
    };
  }
}

const PayStack: FC<{
  onSuccess: () => void;
  onError: () => void;
  setIsLoading: (value: boolean) => void;
  isLoading: boolean;
  usageType?: "order" | "wallet";
  walletOrderData?: any;
  triggerRef?: React.MutableRefObject<(() => void) | null>;
}> = ({
  onSuccess,
  onError,
  isLoading,
  setIsLoading,
  usageType = "order",
  walletOrderData,
  triggerRef,
}) => {
  const [sdkReady, setSdkReady] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const dispatch = useDispatch();

  // ✅ Load PayStack script dynamically
  useEffect(() => {
    if (document.getElementById("paystack-sdk")) {
      setSdkReady(true);
      return;
    }

    // Ensure document.body exists
    if (!document.body) {
      return;
    }

    try {
      const script = document.createElement("script");
      script.id = "paystack-sdk";
      script.src = "https://js.paystack.co/v2/inline.js";
      script.async = true;
      script.onload = () => setSdkReady(true);
      script.onerror = () => console.error("PayStack SDK failed to load.");
      document.body.appendChild(script);

      return () => {
        const existing = document.getElementById("paystack-sdk");
        if (existing?.parentNode) {
          existing.parentNode.removeChild(existing);
        }
      };
    } catch (error) {
      console.error("Error loading PayStack SDK:", error);
    }
  }, []);

  const handlePayment = React.useCallback(async () => {
    if (!sdkReady || typeof window === "undefined" || !window.PaystackPop) {
      console.error("PayStack SDK not ready yet.", {
        sdkReady,
        hasWindow: typeof window !== "undefined",
        hasPaystackPop: typeof window !== "undefined" && !!window.PaystackPop,
      });
      addToast({
        title: "Payment Gateway Loading",
        description: "Please wait for the payment gateway to load.",
        color: "warning",
      });
      return;
    }

    setIsLoading(true);

    try {
      let orderData: PayStackOrderData;
      let transactionId: string | undefined = undefined;

      // ✅ Wallet Flow: Use pre-prepared order data
      if (usageType === "wallet") {
        if (!walletOrderData?.payment_response) {
          addToast({
            title: "Invalid wallet order data",
            color: "danger",
          });
          setIsLoading(false);
          return console.error("Wallet order data is missing");
        }

        orderData = walletOrderData;
        transactionId = walletOrderData.transaction?.id?.toString();
      } else {
        // ✅ Order Flow: Create new PayStack order
        // The server refuses a payment below the order total, so charge the up-to-date one
        const refreshed = await updateCartData(true, false);
        const amount = getCartDataFromRedux()?.payment_summary.payable_amount;

        if (!refreshed?.success || !amount) {
          addToast({
            title: "Could not confirm your order total",
            description: "Please check your cart and try again.",
            color: "danger",
          });
          setIsLoading(false);
          return;
        }

        // ✅ Always create a fresh order to avoid duplicate reference errors
        const res: ApiResponse<PaystackCreateOrderResponse> =
          await paystackCreateOrder({
            amount,
          });

        if (!res.success || !res.data) {
          addToast({
            title: res.message || "Failed to Create Order!",
            color: "danger",
          });
          setIsLoading(false);
          return console.error("Failed to create PayStack order");
        }

        orderData = res.data;
        // Store the payment reference for order creation
        transactionId = res.data?.transaction?.transaction_id;

        // ✅ Ensure we have a valid, unique reference
        if (!orderData.payment_response?.reference) {
          addToast({
            title: "Invalid payment reference",
            color: "danger",
          });
          setIsLoading(false);
          return console.error("Payment reference is missing");
        }
      }

      const processPayment = async (response: PayStackResponse) => {
        setIsConfirming(true);

        try {
          console.log("Processing PayStack payment response:", response);

          const checkoutData: any = {
            reference: response.reference,
            transaction_id: transactionId || response.reference,
            fulfillment_type: store.getState().checkout.deliveryMethod || "delivery_boy",
          };

          console.log("Checkout data being sent:", checkoutData);

          if (usageType === "wallet" && transactionId) {
            checkoutData.wallet_transaction_id = transactionId;
          }

          const res =
            usageType === "wallet" && transactionId
              ? { success: true, message: "Wallet Recharge Done!" }
              : await handleCheckout("paystackPayment", checkoutData);

          console.log("Checkout response:", res);

          if (res?.success) {
            onSuccess();
            addToast({
              title:
                usageType === "wallet"
                  ? "Wallet Recharged Successfully!"
                  : "Order Placed Successfully!",
              color: "success",
            });

            if (usageType !== "wallet") {
              dispatch(setPromoCode(""));
            }
          } else {
            setIsConfirming(false);
            setIsLoading(false);
            addToast({
              title:
                usageType === "wallet"
                  ? "Wallet Recharge Failed!"
                  : "Order Placement Failed!",
              color: "danger",
              description:
                res?.message ||
                "Something went wrong while processing the payment.",
            });
          }
        } catch (error) {
          console.error("Error while processing PayStack payment:", error);
          addToast({
            title: "Unexpected Error",
            color: "danger",
            description:
              "An error occurred while processing your payment. Please try again.",
          });
          setIsConfirming(false);
        } finally {
          setIsLoading(false);
        }
      };

      // Validate payment response before opening popup
      if (!orderData.payment_response?.access_code) {
        console.error("Invalid payment response:", orderData.payment_response);
        addToast({
          title: "Payment Error",
          description: "Invalid payment reference. Please try again.",
          color: "danger",
        });
        setIsLoading(false);
        onError();
        return;
      }

      try {
        const popup = new window.PaystackPop();

        popup.resumeTransaction(orderData.payment_response.access_code, {
          onSuccess: (response: PayStackResponse) => {
            // ✅ Payment successful, process it
            console.log("PayStack payment successful, reference:", response.reference);
            processPayment(response);
          },
          onCancel: () => {
            // ✅ User closed the popup
            console.log("PayStack payment cancelled by user");
            addToast({
              title: "Payment Cancelled",
              description: "You have closed the PayStack checkout.",
              color: "warning",
            });
            setIsConfirming(false);
            setIsLoading(false);
            onError();
          },
        });
      } catch (paystackError) {
        console.error("PayStack SDK error:", paystackError);
        addToast({
          title: "Payment Gateway Error",
          description:
            "An error occurred with the payment gateway. Please try again.",
          color: "danger",
        });
        setIsLoading(false);
        onError();
      }

      setIsLoading(false);
    } catch (err) {
      console.error(err);
      addToast({
        title: "Error",
        description: "Failed to initialize payment. Please try again.",
        color: "danger",
      });
      onError();
      setIsLoading(false);
    }
  }, [
    sdkReady,
    setIsLoading,
    usageType,
    walletOrderData,
    onSuccess,
    onError,
    setIsConfirming,
    dispatch,
  ]);

  // ✅ Expose handlePayment via triggerRef for auto-triggering
  useEffect(() => {
    if (triggerRef && sdkReady && !isLoading && !isConfirming) {
      triggerRef.current = () => {
        if (!isLoading && !isConfirming) {
          handlePayment();
        }
      };
    }
  }, [
    sdkReady,
    walletOrderData,
    triggerRef,
    isLoading,
    isConfirming,
    handlePayment,
  ]);

  return (
    <Button
      onPress={handlePayment}
      isDisabled={!sdkReady}
      color="primary"
      isLoading={isLoading || isConfirming}
    >
      {sdkReady
        ? isConfirming
          ? "Confirming"
          : usageType === "wallet"
            ? "Pay with PayStack"
            : "Pay with PayStack"
        : "Loading..."}
    </Button>
  );
};

export default PayStack;
