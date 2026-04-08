function generatePromptPay(phone, amount) {
    let tlv = (tag, val) => tag + ('00' + val.length).slice(-2) + val;
    let formatPhone = p => "0066" + p.replace(/\D/g, '').replace(/^0/, '');
    
    let aid = tlv('00', 'A000000677010111');
    let p = tlv('01', formatPhone(phone));
    let merchantInfo = tlv('29', aid + p);
    
    let payload = [
        tlv('00', '01'),
        tlv('01', '12'),
        merchantInfo,
        tlv('53', '764'),
        tlv('54', amount.toFixed(2)),
        tlv('58', 'TH'),
        // tlv('62', tlv('05', '***')) // Removed to test if Tag 62 is the culprit
    ].join('');
    
    payload += '6304';
    
    // CRC computation
    let crc = 0xFFFF;
    for (let c = 0; c < payload.length; c++) {
        crc ^= payload.charCodeAt(c) << 8;
        for (let i = 0; i < 8; i++) {
            if (crc & 0x8000) crc = (crc << 1) ^ 0x1021;
            else crc = crc << 1;
        }
        crc &= 0xFFFF;
    }
    
    let crcStr = (crc >>> 0).toString(16).toUpperCase().padStart(4, '0');
    return payload + crcStr;
}

console.log("No 62:", generatePromptPay("0812345678", 100.00));
