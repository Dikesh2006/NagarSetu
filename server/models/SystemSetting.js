import mongoose from 'mongoose';

const systemSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
    },
    autoRoutingEnabled: {
      type: Boolean,
      default: true,
    },
    duplicateRadiusMeters: {
      type: Number,
      default: 350,
      min: 50,
      max: 5000,
    },
    duplicateWindowDays: {
      type: Number,
      default: 14,
      min: 1,
      max: 90,
    },
    hotspotRadiusMeters: {
      type: Number,
      default: 800,
      min: 200,
      max: 5000,
    },
    hotspotMinComplaints: {
      type: Number,
      default: 2,
      min: 2,
      max: 50,
    },
    priorityWeights: {
      criticalUrgency: { type: Number, default: 55 },
      highUrgency: { type: Number, default: 40 },
      mediumUrgency: { type: Number, default: 25 },
      lowUrgency: { type: Number, default: 10 },
      perNearbyReport: { type: Number, default: 10 },
      agePerDay: { type: Number, default: 2 },
    },
    cityName: {
      type: String,
      default: 'Bhopal',
    },
    cityCenter: {
      lat: { type: Number, default: 23.2599 },
      lng: { type: Number, default: 77.4126 },
    },
  },
  { timestamps: true }
);

const SystemSetting = mongoose.model('SystemSetting', systemSettingSchema);
export default SystemSetting;
