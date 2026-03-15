const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const generatePrescriptionPDF = (prescriptionData) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50 });
      const filename = `prescription_${prescriptionData.appointmentId}_${Date.now()}.pdf`;
      const filePath = path.join(__dirname, '../uploads/prescriptions', filename);

      // Ensure directory exists
      const dir = path.join(__dirname, '../uploads/prescriptions');
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const stream = fs.createWriteStream(filePath);
      doc.pipe(stream);

      // --- PDF CONTENT ---
      
      // Header
      doc.fillColor('#444444')
         .fontSize(20)
         .text('DHMS - Digital Healthcare Management System', { align: 'center' });
      
      doc.moveDown();
      doc.fontSize(10).text('Prescription Receipt', { align: 'center' });
      doc.moveDown(2);

      // Doctor & Patient Info
      doc.fontSize(12).text(`Date: ${new Date().toLocaleDateString()}`);
      doc.text(`Appointment ID: ${prescriptionData.appointmentId}`);
      doc.moveDown();

      doc.fillColor('#000000').fontSize(14).text('Doctor Details', { underline: true });
      doc.fontSize(12).text(`Name: ${prescriptionData.doctorName}`);
      doc.text(`Specialization: ${prescriptionData.doctorSpecialization}`);
      doc.text(`Hospital: ${prescriptionData.hospitalName}`);
      doc.moveDown();

      doc.fontSize(14).text('Patient Details', { underline: true });
      doc.fontSize(12).text(`Name: ${prescriptionData.patientName}`);
      doc.text(`Patient ID: ${prescriptionData.patientUniqueId}`);
      doc.moveDown(2);

      // Prescription Content
      doc.fontSize(16).text('PRESCRIPTION / CLINICAL NOTES', { color: '#007bff' });
      doc.rect(50, doc.y, 500, 2).fill('#eeeeee');
      doc.moveDown();
      
      doc.fillColor('#333333').fontSize(12).text(prescriptionData.prescriptionContent, {
        align: 'left',
        lineGap: 5
      });

      doc.moveDown(4);
      
      // Footer
      doc.fontSize(10).fillColor('#888888')
         .text('This is a computer-generated prescription and is valid only after successful payment.', { align: 'center', italic: true });

      doc.end();

      stream.on('finish', () => {
        resolve({
          filename,
          filePath,
          relativeUrl: `/uploads/prescriptions/${filename}`
        });
      });

      stream.on('error', (err) => {
        reject(err);
      });

    } catch (error) {
      reject(error);
    }
  });
};

module.exports = { generatePrescriptionPDF };
