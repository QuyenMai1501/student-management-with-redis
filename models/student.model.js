const { default: mongoose } = require("mongoose");

const student = mongoose.Schema(
  {
    name: { type: String, required: true },
    age: { type: Number, required: true },
  },
  { timestamps: true },
);

const studentModel = mongoose.model("student", student);

module.exports = studentModel;