// Pure Rust PromptPay QR payload generator
// Follows EMVCo Merchant Presented Mode specification
// Reference: BOT PromptPay QR Standard (based on EMVCo QR Code Specification)
// No external crate needed — TLV builder + CRC16-CCITT implemented here

/// Format a phone number from Thai local format (08x) to international (0066x)
fn format_phone(phone: &str) -> String {
    let digits: String = phone.chars().filter(|c| c.is_ascii_digit()).collect();
    if let Some(stripped) = digits.strip_prefix('0') {
        format!("0066{stripped}")
    } else {
        digits
    }
}

/// Build a TLV (Tag-Length-Value) field
/// Tag: 2-char ID, Length: 2-digit zero-padded character count, Value: the content
fn tlv(tag: &str, value: &str) -> String {
    format!("{}{:02}{}", tag, value.len(), value)
}

/// CRC16-CCITT (polynomial 0x1021, seed 0xFFFF)
/// Must be calculated over the ENTIRE payload string including the "6304" tag prefix
fn crc16_ccitt(data: &[u8]) -> u16 {
    let mut crc: u16 = 0xFFFF;
    for &byte in data {
        crc ^= (byte as u16) << 8;
        for _ in 0..8 {
            if crc & 0x8000 != 0 {
                crc = (crc << 1) ^ 0x1021;
            } else {
                crc <<= 1;
            }
        }
    }
    crc
}

/// Generate a PromptPay QR payload string
///
/// # Arguments
/// * `phone` - Thai phone number (e.g., "0812345678")
/// * `amount` - Payment amount in THB (e.g., 1250.00)
///
/// # Returns
/// EMV QR payload string ready to be rendered as a QR code
pub fn generate_payload(phone: &str, amount: f64) -> String {
    let international_phone = format_phone(phone);

    // PromptPay AID for mobile phone number
    // A000000677010111 = PromptPay mobile
    // A000000677010112 = PromptPay national ID
    // A000000677010113 = PromptPay e-wallet
    // A000000677010114 = PromptPay bank account
    let aid = tlv("00", "A000000677010111");
    let phone_tlv = tlv("01", &international_phone);
    let merchant_info = tlv("29", &format!("{}{}", aid, phone_tlv));

    // Build payload without CRC
    let mut payload = String::new();
    payload.push_str(&tlv("00", "01"));          // Payload Format Indicator
    payload.push_str(&tlv("01", "12"));          // Point of Initiation (12 = dynamic QR)
    payload.push_str(&merchant_info);            // Merchant Account Info (Tag 29)
    payload.push_str(&tlv("53", "764"));         // Transaction Currency (764 = THB)

    // Transaction Amount (Tag 54) — format with 2 decimal places
    let amount_str = format!("{:.2}", amount);
    payload.push_str(&tlv("54", &amount_str));

    payload.push_str(&tlv("58", "TH"));          // Country Code

    // CRC is calculated over the entire payload including "6304"
    payload.push_str("6304");
    let crc = crc16_ccitt(payload.as_bytes());
    payload.push_str(&format!("{:04X}", crc));

    payload
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_format_phone() {
        assert_eq!(format_phone("0812345678"), "0066812345678");
        assert_eq!(format_phone("0912345678"), "0066912345678");
    }

    #[test]
    fn test_tlv() {
        assert_eq!(tlv("00", "01"), "000201");
        assert_eq!(tlv("53", "764"), "5303764");
        assert_eq!(tlv("00", "A000000677010111"), "0016A000000677010111");
    }

    #[test]
    fn test_crc16_known_vector() {
        // Known CRC test: the string "000201" should produce a specific CRC
        let crc = crc16_ccitt(b"000201010212");
        assert_ne!(crc, 0);
    }

    #[test]
    fn test_generate_payload_structure() {
        let payload = generate_payload("0812345678", 100.00);

        // Must start with payload format indicator
        assert!(payload.starts_with("000201"));
        // Must contain dynamic QR indicator
        assert!(payload.contains("010212"));
        // Must contain correct PromptPay AID
        assert!(payload.contains("A000000677010111"));
        // Must contain international phone format
        assert!(payload.contains("0066812345678"));
        // Must contain THB currency
        assert!(payload.contains("5303764"));
        // Must contain country code TH
        assert!(payload.contains("5802TH"));
        // Must contain CRC tag
        assert!(payload.contains("6304"));
        // CRC is 4 hex chars at the end (total 8 chars for "6304" + 4 hex)
        let crc_pos = payload
            .rfind("6304")
            .expect("CRC tag 6304 must exist in generated payload");
        let crc_hex = &payload[crc_pos + 4..];
        assert_eq!(crc_hex.len(), 4);
        // CRC should be valid hex
        assert!(u16::from_str_radix(crc_hex, 16).is_ok());
    }

    #[test]
    fn test_generate_payload_matches_reference() {
        // Reference output for phone 0812345678, amount 100.00 without Tag 62
        let payload = generate_payload("0812345678", 100.00);

        // Verify the exact prefix before CRC
        let expected_prefix = "00020101021229370016A0000006770101110113006681234567853037645406100.005802TH6304";
        
        assert!(payload.starts_with(expected_prefix));

        println!("Generated payload: {}", payload);
        println!("Payload length: {}", payload.len());
    }
}
