const express = require("express");
const mongoose = require("mongoose");
const redis = require("redis");
const studentModel = require("./models/student.model");
const app = express();

const connect = async () => {
  try {
    const response = await mongoose.connect(
      "mongodb+srv://mongo01:abcd1234@cluster0.hise2ef.mongodb.net/student_db",
    );
    console.log("Connected to MongoDB:", response.connection.host);
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
  }
};
let redisClient;
const connectRedis = async () => {
  try {
    const uri = "localhost:6379";

    redisClient = redis.createClient({
      url: `redis://${uri}`,
    });

    await redisClient.connect();
    console.log("Connected to Redis");
  } catch (error) {
    console.error("Error connecting to Redis:", error);
  }
};

app.get("/api/v1/students", async (req, res) => {
  const { page = 1, limit = 10, age } = req.query;
  const skip = (page - 1) * limit;
  let filter = {};

  if (age) {
    filter.age = Number(age);
  }

  try {
    // const students = await studentModel.find(filter).skip(skip).limit(limit);
    // res.status(200).json({
    //   data: students,
    //   page: Number(page),
    //   limit: Number(limit),
    // });

    const studentsCacheKey = `students:${JSON.stringify(filter)}:page=${page}:limit=${limit}`;
    const studentsCache = await redisClient.get(studentsCacheKey);

    if (studentsCache) {
      console.log("Serving from cache");
      return res.status(200).json(JSON.parse(studentsCache));
    }

    const pipeline = [{ $skip: skip }, { $limit: Number(limit) }];

    if (Object.keys(filter).length) {
      pipeline.unshift({ $match: filter });
    }

    const students = await studentModel.aggregate(pipeline);

    await redisClient.setEx(
      studentsCacheKey,
      3600,
      JSON.stringify({
        data: students,
        page: Number(page),
        limit: Number(limit),
      }),
    );

    res.status(200).json({
      data: students,
      page: Number(page),
      limit: Number(limit),
    });
  } catch (error) {
    res
      .status(500)
      .json({ error: "Internal Server Error", message: error.message });
  }
});

app.get("/api/v1/students/dump", async (req, res) => {
  try {
    const students = [];

    for (let i = 1; i <= 1000; i++) {
      const student = {
        name: `Student ${i}`,
        age: Math.floor(Math.random() * 10) + 18,
      };
      students.push(student);
    }

    await studentModel.insertMany(students);
    res.status(200).json({ message: "Inserted 1,000 student records" });
  } catch (error) {
    res.status(500).json({ error: "Internal Server Error" });
  }
});

app.listen(3000, () => {
  connect();
  connectRedis();
  console.log("Server is running on port 3000");
});
